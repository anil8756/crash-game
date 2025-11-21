import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/crash/redis";
import {prisma} from "@/lib/prisma";
import { rateLimit } from "@/lib/crash/rateLimit";
import { addRuntimeBet } from "@/lib/crash/engine";
import { verifyToken } from "@/lib/auth/verifyToken";

/**
 * POST /api/crash/bet
 * Expected body:
 * {
 *   amount: number;
 *   autoCashoutAt?: number;
 * }
 *
 * This route:
 * 1. Verifies rate limit
 * 2. Validates an active BETTING phase
 * 3. Validates user and balance
 * 4. Prevents duplicate bets in same round
 * 5. Deducts balance atomically
 * 6. Creates bet in DB
 * 7. Adds bet to live Redis state for crash engine
 * 8. Returns betId to client
 */
export async function POST(req: NextRequest) {
  try {
    const auth = verifyToken(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = auth.userId;

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";

    // Basic rate-limit: 10 requests / 5 seconds
    const allowed = await rateLimit(ip, "bet", 10, 5);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many bet requests" },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { amount, autoCashoutAt } = body;

    if (typeof amount !== "number" || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid bet payload" },
        { status: 400 }
      );
    }

    // Load current round from Redis
    const roundRaw = await redis.get("crash:currentRound");
    if (!roundRaw) {
      return NextResponse.json(
        { error: "No active round found" },
        { status: 400 }
      );
    }

    const round = JSON.parse(roundRaw);

    // Ensure betting window is open
    if (round.status !== "BETTING") {
      return NextResponse.json(
        { error: "Betting is closed for this round" },
        { status: 400 }
      );
    }

    // Validate user
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { balance: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (user.balance < amount) {
      return NextResponse.json(
        { error: "Insufficient balance" },
        { status: 400 }
      );
    }

    // Prevent duplicate bet in this round
    const duplicate = await prisma.crashBet.findFirst({
      where: { userId, roundId: round.roundId },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: "You already placed a bet this round" },
        { status: 400 }
      );
    }

    // Deduct balance + create bet atomically
    const bet = await prisma.$transaction(async (tx: any) => {
      // Deduct user balance
      await tx.user.update({
        where: { id: userId },
        data: { balance: { decrement: amount } },
      });

      // Create the bet record
      return tx.crashBet.create({
        data: {
          userId,
          roundId: round.roundId,
          amount,
          autoCashoutAt: autoCashoutAt || null,
          cashedOut: false,
          status: "OPEN",
        },
      });
    });

    // Add to live in-memory engine runtime state (Redis JSON)
    await addRuntimeBet({
      betId: bet.id,
      userId,
      roundId: round.roundId,
      amount,
      autoCashoutAt: autoCashoutAt || undefined,
      cashedOut: false,
      win: null || undefined,
      cashoutMultiplier: null || undefined,
    });

    // Return betId so BetController can track the bet
    return NextResponse.json(
      {
        success: true,
        betId: bet.id,
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("BET ROUTE ERROR:", err);
    return NextResponse.json(
      { error: "Failed to place bet" },
      { status: 500 }
    );
  }
}
