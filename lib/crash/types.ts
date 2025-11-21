export type RoundStatus = "BETTING" | "IN_PROGRESS" | "CRASHED";

export interface CrashRoundRuntime {
  roundId: string;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  crashPoint: number;
  status: RoundStatus;
  startedAt: number;
}

export interface RuntimeBet {
  userId: string;
  betId: string;
  roundId: string;
  amount: number;
  autoCashoutAt?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number;
  win?: number;
}
