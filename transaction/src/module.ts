import { sameRequest, validAmount } from "./operation";
import {
  Module,
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Headers,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { IsUUID, IsIn, Matches, IsOptional } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { Kafka, Producer, Consumer } from "kafkajs";
import { randomUUID } from "crypto";
class CreateOperation {
  @ApiProperty() @IsUUID() userId!: string;
  @ApiProperty() @IsUUID() operationId!: string;
  @ApiProperty() @Matches(/^[1-9][0-9]*$/) amount!: string;
  @ApiProperty({ enum: ["DEPOSIT", "WITHDRAWL", "TRANSFER"] })
  @IsIn(["DEPOSIT", "WITHDRAWL", "TRANSFER"])
  type!: "DEPOSIT" | "WITHDRAWL" | "TRANSFER";
  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  recipientId?: string;
}
interface Operation {
  operation_id: string;
  user_id: string;
  recipient_id: string | null;
  amount: string;
  type: string;
  status: string;
  failure_reason: string | null;
}
interface Event {
  eventId: string;
  occurredAt: string;
  version: number;
  data: Record<string, string | null>;
}
@Injectable()
class TransactionService implements OnModuleInit, OnModuleDestroy {
  private db = new DataSource({
    type: "postgres",
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? "ci",
    password: process.env.DB_PASSWORD ?? "ci_local",
    database: process.env.DB_NAME ?? "transaction",
  });
  private kafka = new Kafka({
    clientId: "transaction",
    brokers: [process.env.KAFKA_BROKER ?? "localhost:9092"],
  });
  private producer: Producer = this.kafka.producer();
  private consumer: Consumer = this.kafka.consumer({
    groupId: "transaction-balance-v1",
  });
  private timer?: NodeJS.Timeout;
  async onModuleInit() {
    await this.db.initialize();
    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: "BalanceChanged",
      fromBeginning: true,
    });
    await this.consumer.run({
      eachMessage: async ({ message }) => {
        if (message.value)
          await this.accept(JSON.parse(message.value.toString()) as Event);
      },
    });
    this.timer = setInterval(
      () => void this.publish().catch(console.error),
      1000,
    );
  }
  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.consumer.disconnect();
    await this.producer.disconnect();
    await this.db.destroy();
  }
  async create(dto: CreateOperation): Promise<unknown> {
    if (
      dto.type === "TRANSFER" &&
      (!dto.recipientId || dto.recipientId === dto.userId)
    )
      throw new BadRequestException("Recipient required");
    if (dto.type !== "TRANSFER" && dto.recipientId)
      throw new BadRequestException("Recipient is only valid for transfer");
    if (!validAmount(dto.amount))
      throw new BadRequestException("Amount too large");
    const existing = await this.getOrNull(dto.operationId);
    if (existing) {
      if (!sameRequest(existing, dto))
        throw new ConflictException(
          "operationId reused with different parameters",
        );
      return this.view(existing);
    }
    const query = this.db.createQueryRunner();
    await query.connect();
    await query.startTransaction();
    try {
      const event: Event = {
        eventId: randomUUID(),
        occurredAt: new Date().toISOString(),
        version: 1,
        data: {
          transactionId: dto.operationId,
          userId: dto.userId,
          recipientId: dto.recipientId ?? null,
          amount: dto.amount,
          type: dto.type,
        },
      };
      await query.query(
        "INSERT INTO operations(operation_id,user_id,recipient_id,amount,type,status) VALUES ($1,$2,$3,$4,$5,$6)",
        [
          dto.operationId,
          dto.userId,
          dto.recipientId ?? null,
          dto.amount,
          dto.type,
          "PENDING",
        ],
      );
      await query.query(
        "INSERT INTO transaction_outbox(event_id,topic,payload) VALUES ($1,$2,$3)",
        [event.eventId, "TransactionSaved", JSON.stringify(event)],
      );
      await query.commitTransaction();
      return this.view((await this.getOrNull(dto.operationId))!);
    } catch (error) {
      await query.rollbackTransaction();
      if ((error as { code?: string }).code === "23505") {
        const row = await this.getOrNull(dto.operationId);
        if (row) return this.create(dto);
      }
      throw error;
    } finally {
      await query.release();
    }
  }
  private async getOrNull(id: string) {
    const rows: Operation[] = await this.db.query(
      "SELECT * FROM operations WHERE operation_id=$1",
      [id],
    );
    return rows[0] ?? null;
  }
  async get(id: string) {
    return this.view(
      (await this.getOrNull(id)) ??
        (() => {
          throw new BadRequestException("Unknown operation");
        })(),
    );
  }
  async list(
    userId?: string,
    limit = 20,
    offset = 0,
    status?: string,
    type?: string,
  ) {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0
    )
      throw new BadRequestException("Invalid pagination");
    if (status && !["PENDING", "COMPLETED", "FAILED"].includes(status))
      throw new BadRequestException("Invalid status");
    if (type && !["DEPOSIT", "WITHDRAWL", "TRANSFER"].includes(type))
      throw new BadRequestException("Invalid type");
    const rows: Operation[] = await this.db.query(
      "SELECT * FROM operations WHERE ($1::uuid IS NULL OR user_id=$1) AND ($4::text IS NULL OR status=$4) AND ($5::text IS NULL OR type=$5) ORDER BY created_at DESC LIMIT $2 OFFSET $3",
      [userId ?? null, limit, offset, status ?? null, type ?? null],
    );
    return rows.map((row) => this.view(row));
  }
  private view(row: Operation) {
    return {
      operationId: row.operation_id,
      userId: row.user_id,
      recipientId: row.recipient_id,
      amount: row.amount,
      type: row.type,
      status: row.status,
      failureReason: row.failure_reason,
    };
  }
  private async publish() {
    const rows: { event_id: string; topic: string; payload: Event }[] =
      await this.db.query(
        "SELECT * FROM transaction_outbox WHERE published_at IS NULL ORDER BY created_at LIMIT 20",
      );
    for (const row of rows) {
      await this.producer.send({
        topic: row.topic,
        messages: [
          {
            key: row.payload.data.transactionId ?? "",
            value: JSON.stringify(row.payload),
          },
        ],
      });
      await this.db.query(
        "UPDATE transaction_outbox SET published_at=now() WHERE event_id=$1",
        [row.event_id],
      );
    }
  }
  private async accept(event: Event) {
    const id = event.data.transactionId;
    if (!id) return;
    const query = this.db.createQueryRunner();
    await query.connect();
    await query.startTransaction();
    try {
      const inserted: unknown[] = await query.query(
        "INSERT INTO transaction_inbox(event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id",
        [event.eventId],
      );
      if (inserted.length) {
        await query.query(
          "UPDATE operations SET status=$2,failure_reason=$3 WHERE operation_id=$1 AND status=$4",
          [id, event.data.status, event.data.failureReason ?? null, "PENDING"],
        );
      }
      await query.commitTransaction();
    } catch (error) {
      await query.rollbackTransaction();
      throw error;
    } finally {
      await query.release();
    }
  }
}
@Controller("health")
class HealthController {
  @Get() check() {
    return { status: "ok" };
  }
}
@Controller("api/transaction")
class TransactionController {
  constructor(private readonly service: TransactionService) {}
  private check(key: string | undefined) {
    if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY)
      throw new UnauthorizedException();
  }
  @Post() create(
    @Headers("x-internal-api-key") key: string,
    @Body() dto: CreateOperation,
  ) {
    this.check(key);
    return this.service.create(dto);
  }
  @Get() list(
    @Headers("x-internal-api-key") key: string,
    @Query("userId") userId?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Query("status") status?: string,
    @Query("type") type?: string,
  ) {
    this.check(key);
    return this.service.list(
      userId,
      Number(limit ?? 20),
      Number(offset ?? 0),
      status,
      type,
    );
  }
  @Get(":id") get(
    @Headers("x-internal-api-key") key: string,
    @Param("id") id: string,
  ) {
    this.check(key);
    return this.service.get(id);
  }
}
@Module({
  controllers: [HealthController, TransactionController],
  providers: [TransactionService],
})
export class AppModule {}
