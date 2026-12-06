import { sameRequest, validAmount, FinancialRequest } from "./operation";
const request: FinancialRequest = {
  userId: "sender",
  operationId: "id",
  amount: "500",
  type: "DEPOSIT",
};
describe("operation identity and money", () => {
  it("recognizes an identical retry", () =>
    expect(
      sameRequest(
        {
          user_id: "sender",
          recipient_id: null,
          amount: "500",
          type: "DEPOSIT",
        },
        request,
      ),
    ).toBe(true));
  it("rejects changed amount", () =>
    expect(
      sameRequest(
        {
          user_id: "sender",
          recipient_id: null,
          amount: "501",
          type: "DEPOSIT",
        },
        request,
      ),
    ).toBe(false));
  it("rejects changed recipient", () =>
    expect(
      sameRequest(
        {
          user_id: "sender",
          recipient_id: "other",
          amount: "500",
          type: "DEPOSIT",
        },
        request,
      ),
    ).toBe(false));
  it("rejects bigint overflow", () =>
    expect(validAmount("9223372036854775808")).toBe(false));
  it("accepts max bigint", () =>
    expect(validAmount("9223372036854775807")).toBe(true));
  it("rejects zero", () => expect(validAmount("0")).toBe(false));
});
