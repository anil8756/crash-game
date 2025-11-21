import { Server } from "socket.io";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { redis } from "./redis";
import { CrashRoundRuntime, RuntimeBet } from "./types";
import { generateCrashPoint } from "./fairCrash";
import { v4 as uuid } from "uuid";
import { CRASH_CONFIG } from "./config";

/**
 * In-memory guard to ensure the engine starts only once per server process.
 */
let ioInstance: Server | null = null;
let engineStarted = false;

/**
 * Entry point: call this once when initializing Socket.IO.
 */
export function startCrashEngine(io: Server) {
  if (engineStarted) return;
  ioInstance = io;
  engineStarted = true;
  runNewRound();
}

/**
 * Creates a new round, saves it to Redis and DB, and broadcasts ROUND_START.
 */
async function runNewRound() {
  if (!ioInstance) return;

  const serverSeed = crypto.randomBytes(32).toString("hex");
  const clientSeed = crypto.randomBytes(16).toString("hex");
  const nonce = (await redis.incr("crash:nonce")) || 1;

  const runtimeRound: CrashRoundRuntime = {
    roundId: uuid(),
    serverSeed,
    clientSeed,
    nonce,
    crashPoint: generateCrashPoint(serverSeed, clientSeed, nonce),
    status: "BETTING",
    startedAt: Date.now(),
  };

  await redis.set("crash:currentRound", JSON.stringify(runtimeRound));
  await redis.del("crash:currentBets");
  await redis.set("crash:crashed", "false");
  await prisma.crashRound.create({
    data: {
      roundId: runtimeRound.roundId,
      serverSeed: runtimeRound.serverSeed,
      clientSeed: runtimeRound.clientSeed,
      nonce: runtimeRound.nonce,
      crashPoint: runtimeRound.crashPoint,
      startedAt: new Date(runtimeRound.startedAt),
      status: "BETTING",
    },
  });

  ioInstance.emit("ROUND_START", {
    roundId: runtimeRound.roundId,
    crashPoint: runtimeRound.crashPoint,
    status: runtimeRound.status,
    startedAt: runtimeRound.startedAt,
  });

  setTimeout(() => beginFlight(runtimeRound), CRASH_CONFIG.BETTING_DURATION_MS);
}

/**
 * Starts the exponential growth loop. On each tick, it:
 *  - Calculates multiplier.
 *  - Auto-cashes out bets meeting autoCashoutAt.
 *  - Broadcasts TICK.
 *  - Stops when crashPoint is reached, then calls crashRound.
 */
async function beginFlight(runtimeRound: CrashRoundRuntime) {
  if (!ioInstance) return;

  runtimeRound.status = "IN_PROGRESS";
  await redis.set("crash:currentRound", JSON.stringify(runtimeRound));
  await prisma.crashRound.update({
    where: { roundId: runtimeRound.roundId },
    data: { status: "IN_PROGRESS" },
  });

  const startTime = Date.now();

  const interval = setInterval(async () => {
    const elapsed = (Date.now() - startTime) / 1000;
    const multiplier = Math.pow(CRASH_CONFIG.GROWTH_BASE, elapsed);

    await redis.set("crash:multiplier", multiplier.toFixed(2));

    await handleAutoCashouts(runtimeRound.roundId, multiplier);

    if (ioInstance) {
      ioInstance.emit("TICK", {
        roundId: runtimeRound.roundId,
        multiplier,
      });
    }

    if (multiplier >= runtimeRound.crashPoint) {
      clearInterval(interval);
      await crashRound(runtimeRound);
    }
  }, CRASH_CONFIG.TICK_INTERVAL_MS);
}

/**
 * Checks all open bets for auto-cashout and settles them if multiplier is reached.
 */
async function handleAutoCashouts(roundId: string, multiplier: number) {
  const key = `crash:bets:${roundId}`;
  const raw = await redis.get(key);
  if (!raw) return;

  const bets: RuntimeBet[] = JSON.parse(raw);

  let updated = false;

  for (const bet of bets) {
    if (bet.cashedOut) continue;
    if (!bet.autoCashoutAt) continue;
    if (multiplier < bet.autoCashoutAt) continue;

    const win = +(bet.amount * multiplier).toFixed(2);

    bet.cashedOut = true;
    bet.cashoutMultiplier = multiplier;
    bet.win = win;
    updated = true;

    await prisma.crashBet.update({
      where: { id: bet.betId },
      data: {
        cashedOut: true,
        cashoutMultiplier: multiplier,
        win,
        status: "CASHED_OUT",
      },
    });

    const updatedUser = await prisma.user.update({
      where: { id: bet.userId },
      data: { balance: { increment: win } },
      select: { balance: true },
    });

    await emitBalanceUpdate(bet.userId, updatedUser.balance);
  }

  if (updated) {
    await redis.set(key, JSON.stringify(bets));
    await broadcastPlayers(roundId, bets);
  }
}

/**
 * Handles the crash event: marks round as crashed, marks uncahsed bets as lost,
 * computes economy metrics, broadcasts CRASH and ROUND_RESULT, then schedules the next round.
 */
async function crashRound(runtimeRound: CrashRoundRuntime) {
  if (!ioInstance) return;

  runtimeRound.status = "CRASHED";

  await redis.set("crash:currentRound", JSON.stringify(runtimeRound));
  await redis.set("crash:crashed", "true");

  const key = `crash:bets:${runtimeRound.roundId}`;
  const raw = await redis.get(key);
  const bets: RuntimeBet[] = raw ? JSON.parse(raw) : [];

  let totalWagered = 0;
  let totalPaidOut = 0;

  for (const bet of bets) {
    totalWagered += bet.amount;

    if (!bet.cashedOut) {
      bet.cashedOut = false;
      bet.cashoutMultiplier = undefined;
      bet.win = 0;

      await prisma.crashBet.update({
        where: { id: bet.betId },
        data: { status: "LOST", win: 0 },
      });
    } else if (bet.win) {
      totalPaidOut += bet.win;
    }
  }

  await prisma.crashRound.update({
    where: { roundId: runtimeRound.roundId },
    data: {
      status: "CRASHED",
      endedAt: new Date(),
      totalWagered,
      totalPaidOut,
    },
  });

  ioInstance.emit("CRASH", {
    roundId: runtimeRound.roundId,
    crashPoint: runtimeRound.crashPoint,
  });

  ioInstance.emit("ROUND_RESULT", {
    roundId: runtimeRound.roundId,
    crashPoint: runtimeRound.crashPoint,
    totalWagered,
    totalPaidOut,
  });

  setTimeout(runNewRound, CRASH_CONFIG.NEXT_ROUND_DELAY_MS);
}

/**
 * Adds a new bet to Redis runtime list, supports multiple bets per user,
 * and broadcasts live players list to all clients.
 */
export async function addRuntimeBet(bet: RuntimeBet) {
  const key = `crash:bets:${bet.roundId}`;
  const raw = await redis.get(key);
  const bets: RuntimeBet[] = raw ? JSON.parse(raw) : [];
  bets.push(bet);
  await redis.set(key, JSON.stringify(bets));
  await broadcastPlayers(bet.roundId, bets);
}

/**
 * Broadcasts live players list for the current round.
 */
async function broadcastPlayers(roundId: string, bets: RuntimeBet[]) {
  if (!ioInstance) return;

  const simplified = bets.map((b) => ({
    betId: b.betId,
    userId: b.userId,
    amount: b.amount,
    autoCashoutAt: b.autoCashoutAt,
    cashedOut: b.cashedOut,
    cashoutMultiplier: b.cashoutMultiplier,
    win: b.win,
  }));

  ioInstance.emit("PLAYERS_UPDATE", {
    roundId,
    bets: simplified,
  });
}

export async function applyRuntimeCashout(
  roundId: string,
  betId: string,
  multiplier: number,
  winAmount: number
) {
  const key = `crash:bets:${roundId}`;
  const raw = await redis.get(key);
  if (!raw) return;

  const bets: RuntimeBet[] = JSON.parse(raw);
  let updated = false;

  const nextBets = bets.map((bet) => {
    if (bet.betId !== betId) return bet;

    updated = true;
    return {
      ...bet,
      cashedOut: true,
      cashoutMultiplier: multiplier,
      win: winAmount,
    };
  });

  if (!updated) return;

  await redis.set(key, JSON.stringify(nextBets));
  await broadcastPlayers(roundId, nextBets);
}

export async function emitBalanceUpdate(userId: string, balance: number) {
  if (!ioInstance) return;

  ioInstance.emit("BALANCE_UPDATE", {
    userId,
    balance,
  });
}
