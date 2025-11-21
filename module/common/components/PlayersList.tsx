"use client";

interface PlayerBet {
  betId: string;
  userId: string;
  amount: number;
  autoCashoutAt?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number;
  win?: number;
}

interface Props {
  bets: PlayerBet[];
}

export function PlayersList({ bets }: Props) {
  if (!bets.length) return null;

  return (
    <div className="w-full max-w-4xl mt-4 bg-white/5 border border-white/10 rounded-xl p-3 text-xs">
      <div className="font-semibold mb-2 opacity-80">Live bets</div>
      <div className="max-h-40 overflow-y-auto space-y-1">
        {bets.map((b) => (
          <div key={b.betId} className="flex justify-between">
            <span className="font-mono">
              {b.userId.slice(0, 6)}... bet {b.amount.toFixed(2)}
            </span>
            <span>
              {b.cashedOut && b.cashoutMultiplier
                ? `Cashout @ ${b.cashoutMultiplier.toFixed(2)}x`
                : b.autoCashoutAt
                ? `Auto @ ${b.autoCashoutAt.toFixed(2)}x`
                : "Open"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
