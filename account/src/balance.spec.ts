import { rejectBalanceChange } from "./balance";
describe("financial balance rules", () => {
  it("accepts a deposit", () =>
    expect(rejectBalanceChange("DEPOSIT", 500n, 0n)).toBeNull());
  it("rejects insufficient funds", () =>
    expect(rejectBalanceChange("WITHDRAWL", 501n, 500n)).toBe(
      "Insufficient funds",
    ));
  it("checks both sides of transfer", () =>
    expect(rejectBalanceChange("TRANSFER", 120n, 350n, 0n)).toBeNull());
  it("rejects missing recipient", () =>
    expect(rejectBalanceChange("TRANSFER", 120n, 350n)).toBe("User not found"));
  it("rejects overflow", () =>
    expect(rejectBalanceChange("DEPOSIT", 1n, 9223372036854775807n)).toBe(
      "Balance limit exceeded",
    ));
  it("rejects nonpositive amounts", () =>
    expect(rejectBalanceChange("DEPOSIT", 0n, 0n)).toBe("Invalid amount"));
});
