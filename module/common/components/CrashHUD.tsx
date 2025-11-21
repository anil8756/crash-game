"use client";

interface RoundHistoryEntry {
  roundId: string;
  crashPoint: number;
  totalWagered: number;
  totalPaidOut: number;
}

interface Props {
  phase: string;
  multiplier: number;
  round: any;
  history: RoundHistoryEntry[];
}

export function CrashHUD({ phase, multiplier, round, history }: Props) {
  return (
    <div className="w-full max-w-4xl mt-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-5xl font-bold">
            {phase === "CRASHED" ? "CRASHED" : `${multiplier.toFixed(2)}x`}
          </div>
          <div className="text-sm opacity-70 mt-1">
            Phase:{" "}
            <span className="font-semibold">
              {phase === "WAITING" && "Waiting for next round"}
              {phase === "BETTING" && "Place your bets"}
              {phase === "IN_PROGRESS" && "Round live"}
              {phase === "CRASHED" && "Round crashed"}
            </span>
          </div>
        </div>
        {round && (
          <div className="text-right text-xs opacity-70 space-y-1">
            <div>Round: {round.roundId?.slice(0, 8)}...</div>
            <div>Crash target: {round.crashPoint?.toFixed(2)}x</div>
            <div className="mt-1">
              <div className="font-semibold">Seeds</div>
              <div className="font-mono break-all">serverSeed: {round.serverSeed}</div>
              <div className="font-mono break-all">clientSeed: {round.clientSeed}</div>
              <div className="font-mono">nonce: {round.nonce}</div>
            </div>
          </div>
        )}
      </div>

      {history.length > 0 && (
        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
          <div className="text-xs font-semibold mb-2 opacity-80">
            Recent rounds
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {history.slice(0, 12).map((r, i) => {
              let color = "text-green-400";
              if (r.crashPoint < 2) color = "text-red-400";
              else if (r.crashPoint < 5) color = "text-yellow-300";

              return (
                <span key={r.roundId + i} className={`${color} font-semibold`}>
                  {r.crashPoint.toFixed(2)}x
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
