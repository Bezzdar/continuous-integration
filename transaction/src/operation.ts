export interface FinancialRequest {
  userId: string;
  operationId: string;
  recipientId?: string;
  amount: string;
  type: "DEPOSIT" | "WITHDRAWL" | "TRANSFER";
}
export interface StoredOperation {
  user_id: string;
  recipient_id: string | null;
  amount: string;
  type: string;
}
export function sameRequest(
  existing: StoredOperation,
  request: FinancialRequest,
): boolean {
  return (
    existing.user_id === request.userId &&
    existing.recipient_id === (request.recipientId ?? null) &&
    existing.amount === request.amount &&
    existing.type === request.type
  );
}
export function validAmount(amount: string): boolean {
  return /^[1-9][0-9]*$/.test(amount) && BigInt(amount) <= 9223372036854775807n;
}
