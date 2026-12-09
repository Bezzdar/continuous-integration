import {
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { AuthService } from "./module";
describe("AuthService", () => {
  afterEach(() => jest.restoreAllMocks());
  it("hashes a registration password and issues tokens", async () => {
    const set = jest.fn().mockResolvedValue("OK");
    const service = new AuthService();
    Object.assign(service, {
      redis: { set, ping: jest.fn().mockResolvedValue("PONG") },
    });
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: "user-1",
        email: "student@example.test",
        balance: "0",
      }),
    } as Response);
    const result = await service.register({
      email: "student@example.test",
      password: "StrongPass123",
    });
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
      passwordHash: string;
    };
    expect(sent.passwordHash).not.toBe("StrongPass123");
    expect(await bcrypt.compare("StrongPass123", sent.passwordHash)).toBe(true);
    expect(result.accessToken).toBeTruthy();
    const refresh = jwt.verify(
      result.refreshToken,
      "unit_test_only_secret_32_characters_JWT_REFRESH_SECRET",
    ) as { typ: string };
    expect(refresh.typ).toBe("refresh");
    expect(() =>
      jwt.verify(
        result.refreshToken,
        "unit_test_only_secret_32_characters_JWT_ACCESS_SECRET",
      ),
    ).toThrow();
    expect(set).toHaveBeenCalledTimes(1);
  });
  it("reports unavailable Account as HTTP 503", async () => {
    const service = new AuthService();
    Object.assign(service, {
      redis: { ping: jest.fn().mockResolvedValue("PONG") },
    });
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
    await expect(
      service.register({
        email: "student@example.test",
        password: "StrongPass123",
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it("does not create an account when Redis is unavailable", async () => {
    const service = new AuthService();
    Object.assign(service, {
      redis: { ping: jest.fn().mockRejectedValue(new Error("offline")) },
    });
    const fetchMock = jest.spyOn(global, "fetch");
    await expect(
      service.register({
        email: "student@example.test",
        password: "StrongPass123",
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects a wrong password", async () => {
    const hash = await bcrypt.hash("correct-password", 4);
    const service = new AuthService();
    jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "user-1",
        email: "student@example.test",
        password_hash: hash,
      }),
    } as Response);
    await expect(
      service.login({
        email: "student@example.test",
        password: "wrong-password",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it("rejects a consumed refresh token", async () => {
    const service = new AuthService();
    const getdel = jest.fn().mockResolvedValue(null);
    Object.assign(service, { redis: { getdel } });
    const refreshToken = jwt.sign(
      { sub: "user-1", typ: "refresh", jti: "used" },
      "unit_test_only_secret_32_characters_JWT_REFRESH_SECRET",
    );
    await expect(service.refresh({ refreshToken })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(getdel).toHaveBeenCalledWith("refresh:used");
  });
});
