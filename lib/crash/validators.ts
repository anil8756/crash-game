export function validateBetAmount(amount: number): boolean {
    return typeof amount === "number" && amount > 0 && amount <= 50000;
  }
  