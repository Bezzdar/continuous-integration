import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { DataSource } from "typeorm";
import { Kafka, Producer, Consumer } from "kafkajs";
import { randomUUID } from "crypto";
interface Event {
  eventId: string;
  occurredAt: string;
  version: number;
  data: {
    transactionId: string;
    userId: string;
    recipientId: string | null;
    amount: string;
    type: string;
    status?: string;
    failureReason?: string | null;
  };
}
interface User {
  id: string;
  balance: string;
}
@Injectable()
export class FinanceWorker implements OnModuleInit, OnModuleDestroy {
  private db = new DataSource({
    type: "postgres",
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? "ci",
    password: process.env.DB_PASSWORD ?? "ci_local",
    database: process.env.DB_NAME ?? "account",
  });
  private kafka = new Kafka({
    clientId: "account",
    brokers: [process.env.KAFKA_BROKER ?? "localhost:9092"],
  });
  private consumer: Consumer = this.kafka.consumer({
    groupId: "account-finance-v1",
  });
  private producer: Producer = this.kafka.producer();
  private timer?: NodeJS.Timeout;
  async onModuleInit() {
    await this.db.initialize();
    await this.producer.connect();
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: "TransactionSaved",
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
  private async accept(event: Event) {
    const d = event.data;
    const amount = BigInt(d.amount);
    const q = this.db.createQueryRunner();
    await q.connect();
    await q.startTransaction();
    try {
      const added: unknown[] = await q.query(
        "INSERT INTO account_inbox(event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id",
        [event.eventId],
      );
      if (!added.length) {
        await q.commitTransaction();
        return;
      }
      const prior: unknown[] = await q.query(
        "SELECT operation_id FROM balance_operation WHERE operation_id=$1",
        [d.transactionId],
      );
      if (prior.length) {
        await q.commitTransaction();
        return;
      }
      const ids =
        d.type === "TRANSFER" && d.recipientId
          ? [d.userId, d.recipientId].sort()
          : [d.userId];
      const users: User[] = await q.query(
        "SELECT id,balance FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
        [ids],
      );
      const sender = users.find((user) => user.id === d.userId);
      const recipient = users.find((user) => user.id === d.recipientId);
      let failure: string | null = null;
      if (!sender || (d.type === "TRANSFER" && !recipient))
        failure = "User not found";
      else if (amount <= 0n || amount > 9223372036854775807n)
        failure = "Invalid amount";
      else if (d.type !== "DEPOSIT" && BigInt(sender.balance) < amount)
        failure = "Insufficient funds";
      else if (
        d.type === "DEPOSIT" &&
        BigInt(sender.balance) + amount > 9223372036854775807n
      )
        failure = "Balance limit exceeded";
      else if (
        d.type === "TRANSFER" &&
        recipient &&
        BigInt(recipient.balance) + amount > 9223372036854775807n
      )
        failure = "Balance limit exceeded";
      if (!failure && sender) {
        if (d.type === "DEPOSIT")
          await q.query("UPDATE users SET balance=balance+$2 WHERE id=$1", [
            d.userId,
            d.amount,
          ]);
        else
          await q.query("UPDATE users SET balance=balance-$2 WHERE id=$1", [
            d.userId,
            d.amount,
          ]);
        if (d.type === "TRANSFER")
          await q.query("UPDATE users SET balance=balance+$2 WHERE id=$1", [
            d.recipientId,
            d.amount,
          ]);
      }
      const status = failure ? "FAILED" : "COMPLETED";
      await q.query(
        "INSERT INTO balance_operation(operation_id,type,amount,status) VALUES ($1,$2,$3,$4)",
        [d.transactionId, d.type, d.amount, status],
      );
      const response: Event = {
        eventId: randomUUID(),
        occurredAt: new Date().toISOString(),
        version: 1,
        data: { ...d, status, failureReason: failure },
      };
      await q.query(
        "INSERT INTO account_outbox(event_id,payload) VALUES ($1,$2)",
        [response.eventId, JSON.stringify(response)],
      );
      await q.commitTransaction();
    } catch (error) {
      await q.rollbackTransaction();
      throw error;
    } finally {
      await q.release();
    }
  }
  private async publish() {
    const rows: { event_id: string; payload: Event }[] = await this.db.query(
      "SELECT * FROM account_outbox WHERE published_at IS NULL ORDER BY event_id LIMIT 20",
    );
    for (const row of rows) {
      await this.producer.send({
        topic: "BalanceChanged",
        messages: [
          {
            key: row.payload.data.transactionId,
            value: JSON.stringify(row.payload),
          },
        ],
      });
      await this.db.query(
        "UPDATE account_outbox SET published_at=now() WHERE event_id=$1",
        [row.event_id],
      );
    }
  }
}
