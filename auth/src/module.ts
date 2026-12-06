import {
  Module,
  Controller,
  Get,
  Post,
  Body,
  Headers,
  UnauthorizedException,
  ConflictException,
  Injectable,
  OnModuleDestroy,
} from "@nestjs/common";
import { IsEmail, IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Redis from "ioredis";
import { randomUUID } from "crypto";
class Credentials {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(8) password!: string;
}
class Refresh {
  @ApiProperty() @IsString() refreshToken!: string;
}
interface Account {
  id: string;
  email: string;
  password_hash?: string;
  balance: string;
}
@Injectable()
export class AuthService implements OnModuleDestroy {
  private redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    lazyConnect: true,
  });
  private accountUrl = process.env.ACCOUNT_URL ?? "http://localhost:9000";
  private secret =
    process.env.JWT_SECRET ?? "test_only_secret_change_before_deploy_32";
  private key = process.env.INTERNAL_API_KEY ?? "test_only_internal_key";
  async onModuleDestroy() {
    this.redis.disconnect();
  }
  private async account(path: string, init?: RequestInit) {
    const response = await fetch(this.accountUrl + path, {
      ...init,
      headers: {
        "content-type": "application/json",
        "x-internal-api-key": this.key,
      },
    });
    return response;
  }
  async register(dto: Credentials) {
    const hash = await bcrypt.hash(dto.password, 12);
    const response = await this.account("/api/users", {
      method: "POST",
      body: JSON.stringify({ email: dto.email, passwordHash: hash }),
    });
    if (response.status === 409)
      throw new ConflictException("Email already exists");
    if (!response.ok) throw new UnauthorizedException("Account unavailable");
    const user = (await response.json()) as Account;
    return this.tokens(user);
  }
  async login(dto: Credentials) {
    const response = await this.account(
      "/internal/users/by-email/" + encodeURIComponent(dto.email),
    );
    if (!response.ok) throw new UnauthorizedException();
    const user = (await response.json()) as Account;
    if (
      !user.password_hash ||
      !(await bcrypt.compare(dto.password, user.password_hash))
    )
      throw new UnauthorizedException();
    return this.tokens(user);
  }
  private async tokens(user: Account) {
    const accessToken = jwt.sign(
      { sub: user.id, email: user.email },
      this.secret,
      { expiresIn: "15m" },
    );
    const refreshToken = randomUUID();
    await this.redis.set(
      "refresh:" + refreshToken,
      user.id,
      "EX",
      7 * 24 * 3600,
    );
    return { userId: user.id, accessToken, refreshToken };
  }
  async refresh(dto: Refresh) {
    const id = await this.redis.getdel("refresh:" + dto.refreshToken);
    if (!id) throw new UnauthorizedException();
    const response = await this.account("/api/users/" + id);
    if (!response.ok) throw new UnauthorizedException();
    return this.tokens((await response.json()) as Account);
  }
  async me(header: string | undefined) {
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException();
    let id: string;
    try {
      id = (jwt.verify(header.slice(7), this.secret) as { sub: string }).sub;
    } catch {
      throw new UnauthorizedException();
    }
    const response = await this.account("/api/users/" + id);
    if (!response.ok) throw new UnauthorizedException();
    return response.json();
  }
}
@Controller("health")
class HealthController {
  @Get() check() {
    return { status: "ok" };
  }
}
@Controller("api/auth")
class AuthController {
  constructor(private readonly service: AuthService) {}
  @Post("register") register(@Body() dto: Credentials) {
    return this.service.register(dto);
  }
  @Post("login") login(@Body() dto: Credentials) {
    return this.service.login(dto);
  }
  @Post("refresh") refresh(@Body() dto: Refresh) {
    return this.service.refresh(dto);
  }
  @Get("me") me(@Headers("authorization") header: string | undefined) {
    return this.service.me(header);
  }
}
@Module({
  controllers: [HealthController, AuthController],
  providers: [AuthService],
})
export class AppModule {}
