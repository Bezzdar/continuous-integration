export type FinancialType = "DEPOSIT" | "WITHDRAWL" | "TRANSFER";
const MAX = 9223372036854775807n;
export function rejectBalanceChange(
  type: FinancialType,
  amount: bigint,
  sender: bigint | undefined,
  recipient?: bigint,
): string | null {
  if (sender === undefined || (type === "TRANSFER" && recipient === undefined))
    return "User not found";
  if (amount <= 0n || amount > MAX) return "Invalid amount";
  if (type !== "DEPOSIT" && sender < amount) return "Insufficient funds";
  if (type === "DEPOSIT" && sender + amount > MAX)
    return "Balance limit exceeded";
  if (
    type === "TRANSFER" &&
    recipient !== undefined &&
    recipient + amount > MAX
  )
    return "Balance limit exceeded";
  return null;
}
