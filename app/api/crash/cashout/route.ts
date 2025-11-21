import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/crash/redis";
import { rateLimit } from "@/lib/crash/rateLimit";
import { applyRuntimeCashout, emitBalanceUpdate } from "@/lib/crash/engine";
import { verifyToken } from "@/lib/auth/verifyToken";

/**
 * POST /api/crash/cashout
 * Server authoritative manual cashout.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = verifyToken(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";

    const allowed = await rateLimit(ip, "cashout", 10, 5);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many cashout requests" },
        { status: 429 }
      );
    }

    const { betId } = await req.json();

    if (!auth.userId || !betId) {
      return NextResponse.json(
        { error: "Missing userId or betId" },
        { status: 400 }
      );
    }

    // 1) Validate active round
    const roundRaw = await redis.get("crash:currentRound");
    const multiplierRaw = await redis.get("crash:multiplier");
    const crashedRaw = await redis.get("crash:crashed");

    if (!roundRaw || !multiplierRaw) {
      return NextResponse.json(
        { error: "No active round" },
        { status: 400 }
      );
    }

    const round = JSON.parse(roundRaw);
    const multiplier = Number(multiplierRaw);
    const hasCrashed = crashedRaw === "true";

    // 2) If crash already happened → player cannot cash out
    if (hasCrashed) {
      return NextResponse.json(
        { error: "Round already crashed" },
        { status: 400 }
      );
    }

    // 3) Load bet from DB
    const bet = await prisma.crashBet.findUnique({
      where: { id: betId },
    });

    if (!bet) {
      return NextResponse.json(
        { error: "Bet not found" },
        { status: 404 }
      );
    }

    // 4) Security: Ensure bet belongs to this user
    if (bet.userId !== auth.userId) {
      return NextResponse.json(
        { error: "Unauthorized cashout attempt" },
        { status: 403 }
      );
    }

    // 5) Ensure bet belongs to current round
    if (bet.roundId !== round.roundId) {
      return NextResponse.json(
        { error: "Bet is not part of the current round" },
        { status: 400 }
      );
    }

    // 6) Prevent double-cashout or invalid states
    if (bet.status !== "OPEN" || bet.cashedOut) {
      return NextResponse.json(
        { error: "Bet already settled" },
        { status: 400 }
      );
    }

    // 7) Calculate win based on current server multiplier
    const winAmount = Number((bet.amount * multiplier).toFixed(2));

    // 8) Atomic update to prevent race conditions
    const { newBalance } = await prisma.$transaction(async (tx: any) => {
      // Update bet first (this prevents race double-cashout)
      await tx.crashBet.update({
        where: { id: betId },
        data: {
          cashedOut: true,
          cashoutMultiplier: multiplier,
          win: winAmount,
          status: "CASHED_OUT",
        },
      });

      // Credit user balance
      const user = await tx.user.update({
        where: { id: auth.userId },
        data: {
          balance: {
            increment: winAmount,
          },
        },
        select: { balance: true },
      });

      return { newBalance: user.balance };
    });

    await applyRuntimeCashout(round.roundId, betId, multiplier, winAmount);
    await emitBalanceUpdate(auth.userId, newBalance);

    return NextResponse.json(
      {
        success: true,
        multiplier,
        win: winAmount,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("CASHOUT ROUTE ERROR:", err);
    return NextResponse.json(
      { error: "Cashout failed" },
      { status: 500 }
    );
  }
}
