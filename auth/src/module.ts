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
function requiredSecret(name: string): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === "test")
    return "unit_test_only_secret_32_characters_" + name;
  throw new Error(`${name} is required`);
}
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
  private accessSecret = requiredSecret("JWT_ACCESS_SECRET");
  private refreshSecret = requiredSecret("JWT_REFRESH_SECRET");
  private key = requiredSecret("INTERNAL_API_KEY");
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
      this.accessSecret,
      { expiresIn: "15m" },
    );
    const jti = randomUUID();
    const refreshToken = jwt.sign(
      { sub: user.id, typ: "refresh", jti },
      this.refreshSecret,
      { expiresIn: "7d" },
    );
    await this.redis.set("refresh:" + jti, user.id, "EX", 7 * 24 * 3600);
    return { userId: user.id, accessToken, refreshToken };
  }
  async refresh(dto: Refresh) {
    let payload: { sub: string; typ: string; jti: string };
    try {
      payload = jwt.verify(
        dto.refreshToken,
        this.refreshSecret,
      ) as typeof payload;
    } catch {
      throw new UnauthorizedException();
    }
    if (payload.typ !== "refresh" || !payload.jti || !payload.sub)
      throw new UnauthorizedException();
    const id = await this.redis.getdel("refresh:" + payload.jti);
    if (!id || id !== payload.sub) throw new UnauthorizedException();
    const response = await this.account("/api/users/" + id);
    if (!response.ok) throw new UnauthorizedException();
    return this.tokens((await response.json()) as Account);
  }
  async me(header: string | undefined) {
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException();
    let id: string;
    try {
      id = (jwt.verify(header.slice(7), this.accessSecret) as { sub: string })
        .sub;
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
