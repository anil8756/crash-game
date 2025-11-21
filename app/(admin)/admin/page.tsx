import { prisma } from "@/lib/prisma";

export default async function CrashAdminPage() {
  const [rounds, aggregate] = await Promise.all([
    prisma.crashRound.findMany({
      orderBy: { startedAt: "desc" },
      take: 50,
    }),
    prisma.crashRound.aggregate({
      _sum: { totalWagered: true, totalPaidOut: true },
    }),
  ]);

  const totalWagered = aggregate._sum.totalWagered || 0;
  const totalPaidOut = aggregate._sum.totalPaidOut || 0;
  const profit = totalWagered - totalPaidOut;
  const rtp = totalWagered > 0 ? (totalPaidOut / totalWagered) * 100 : 0;

  return (
    <div className="min-h-screen bg-black text-white p-6">
      <h1 className="text-2xl font-bold mb-4">Crash Game Analytics</h1>

      <div className="flex gap-4 mb-6">
        <div className="bg-white/5 p-4 rounded-xl">
          <div className="text-xs opacity-70">Total wagered</div>
          <div className="text-xl font-semibold">{totalWagered.toFixed(2)}</div>
        </div>
        <div className="bg-white/5 p-4 rounded-xl">
          <div className="text-xs opacity-70">Total paid out</div>
          <div className="text-xl font-semibold">{totalPaidOut.toFixed(2)}</div>
        </div>
        <div className="bg-white/5 p-4 rounded-xl">
          <div className="text-xs opacity-70">Profit</div>
          <div className="text-xl font-semibold">{profit.toFixed(2)}</div>
        </div>
        <div className="bg-white/5 p-4 rounded-xl">
          <div className="text-xs opacity-70">RTP</div>
          <div className="text-xl font-semibold">{rtp.toFixed(2)}%</div>
        </div>
      </div>

      <div className="bg-white/5 rounded-xl p-4 text-xs">
        <div className="font-semibold mb-2">Last rounds</div>
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-left py-1">Round</th>
              <th className="text-left py-1">Crash</th>
              <th className="text-left py-1">Wagered</th>
              <th className="text-left py-1">Paid out</th>
            </tr>
          </thead>
          <tbody>
            {rounds.map((r: any) => (
              <tr key={r.id}>
                <td className="py-1">{r.roundId.slice(0, 8)}...</td>
                <td className="py-1">{r.crashPoint.toFixed(2)}x</td>
                <td className="py-1">{r.totalWagered.toFixed(2)}</td>
                <td className="py-1">{r.totalPaidOut.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
