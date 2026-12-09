import { FinanceWorker } from "./finance";
import {
  Module,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  NotFoundException,
  ServiceUnavailableException,
  ConflictException,
  Injectable,
  Headers,
  UnauthorizedException,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { IsEmail, IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { DataSource } from "typeorm";
import { randomUUID } from "crypto";

class CreateUserDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(8) passwordHash!: string;
}
class UpdateUserDto {
  @ApiProperty() @IsString() name!: string;
}
interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string | null;
  balance: string;
}
@Injectable()
class AccountService implements OnModuleInit, OnModuleDestroy {
  private db = new DataSource({
    type: "postgres",
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USER ?? "ci",
    password: process.env.DB_PASSWORD ?? "ci_local",
    database: process.env.DB_NAME ?? "account",
    synchronize: false,
  });
  async onModuleInit() {
    await this.db.initialize();
  }
  async onModuleDestroy() {
    await this.db.destroy();
  }
  async ready() {
    try {
      await this.db.query("SELECT 1");
    } catch {
      throw new ServiceUnavailableException("Database unavailable");
    }
    return { status: "ok" };
  }
  async create(input: CreateUserDto) {
    try {
      const rows: UserRow[] = await this.db.query(
        "INSERT INTO users(id,email,password_hash,balance) VALUES ($1,$2,$3,0) RETURNING *",
        [randomUUID(), input.email.toLowerCase(), input.passwordHash],
      );
      return this.public(rows[0]);
    } catch (error) {
      if ((error as { code?: string }).code === "23505")
        throw new ConflictException("Email already exists");
      throw error;
    }
  }
  async get(id: string) {
    const rows: UserRow[] = await this.db.query(
      "SELECT * FROM users WHERE id=$1",
      [id],
    );
    if (!rows[0]) throw new NotFoundException();
    return this.public(rows[0]);
  }
  async credentials(email: string) {
    const rows: UserRow[] = await this.db.query(
      "SELECT * FROM users WHERE email=$1",
      [email.toLowerCase()],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0];
  }
  async list() {
    const rows: UserRow[] = await this.db.query(
      "SELECT * FROM users ORDER BY email",
    );
    return rows.map((row) => this.public(row));
  }
  async update(id: string, input: UpdateUserDto) {
    const result: [UserRow[], number] = await this.db.query(
      "UPDATE users SET name=$2 WHERE id=$1 RETURNING *",
      [id, input.name],
    );
    const row = result[0][0];
    if (!row) throw new NotFoundException();
    return this.public(row);
  }
  async remove(id: string) {
    const result: [UserRow[], number] = await this.db.query(
      "DELETE FROM users WHERE id=$1 RETURNING *",
      [id],
    );
    if (!result[0][0]) throw new NotFoundException();
    return { deleted: true };
  }
  private public(row: UserRow) {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      balance: row.balance,
    };
  }
}
@Controller("health")
class HealthController {
  @Get() check() {
    return { status: "ok" };
  }
}
@Controller("ready")
class ReadinessController {
  constructor(private readonly service: AccountService) {}
  @Get() check() {
    return this.service.ready();
  }
}
@Controller("api/users")
class AccountController {
  constructor(private readonly service: AccountService) {}
  @Post() create(
    @Body() dto: CreateUserDto,
    @Headers("x-internal-api-key") key: string,
  ) {
    if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY)
      throw new UnauthorizedException();
    return this.service.create(dto);
  }
  private check(key: string) {
    if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY)
      throw new UnauthorizedException();
  }
  @Get() list(@Headers("x-internal-api-key") key: string) {
    this.check(key);
    return this.service.list();
  }
  @Get(":id") get(
    @Param("id") id: string,
    @Headers("x-internal-api-key") key: string,
  ) {
    this.check(key);
    return this.service.get(id);
  }
  @Patch(":id") update(
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
    @Headers("x-internal-api-key") key: string,
  ) {
    this.check(key);
    return this.service.update(id, dto);
  }
  @Delete(":id") remove(
    @Param("id") id: string,
    @Headers("x-internal-api-key") key: string,
  ) {
    this.check(key);
    return this.service.remove(id);
  }
}
@Controller("internal/users")
class InternalController {
  constructor(private readonly service: AccountService) {}
  @Get("by-email/:email") credentials(
    @Param("email") email: string,
    @Headers("x-internal-api-key") key: string,
  ) {
    if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY)
      throw new UnauthorizedException();
    return this.service.credentials(email);
  }
}
@Module({
  controllers: [
    HealthController,
    ReadinessController,
    AccountController,
    InternalController,
  ],
  providers: [AccountService, FinanceWorker],
})
export class AppModule {}
