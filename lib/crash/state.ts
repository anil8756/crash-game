import { redis } from "./redis";

/**
 * Runtime bet structure stored inside crash:players JSON array.
 */
export interface RuntimeBet {
  betId: string;
  userId: string;
  roundId: string;
  amount: number;
  autoCashoutAt?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number | null;
  win?: number | null;
}

/**
 * Round state stored as stringified JSON at crash:currentRound.
 */
export interface RoundState {
  roundId: string;
  phase: "BETTING" | "IN_PROGRESS" | "CRASHED" | "WAITING";
  multiplier: number;
  crashPoint: number;
  startedAt: number;
}

/* -------------------------------------------------------------------------- */
/*                                ROUND STATE                                 */
/* -------------------------------------------------------------------------- */

/**
 * Load the current round state from Redis.
 */
export async function getCurrentRoundState(): Promise<RoundState | null> {
  const raw = await redis.get("crash:currentRound");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Save the round state back to Redis.
 */
export async function setCurrentRoundState(state: RoundState) {
  await redis.set("crash:currentRound", JSON.stringify(state));
}

/**
 * Update multiplier during IN_PROGRESS.
 */
export async function updateMultiplier(multiplier: number) {
  const state = await getCurrentRoundState();
  if (!state) return;

  state.multiplier = multiplier;

  await redis.set("crash:multiplier", multiplier.toString());
  await redis.set("crash:currentRound", JSON.stringify(state));
}

/* -------------------------------------------------------------------------- */
/*                               PLAYER RUNTIME                               */
/* -------------------------------------------------------------------------- */

/**
 * Get live runtime bet list.
 */
export async function getRuntimePlayers(): Promise<RuntimeBet[]> {
  const raw = await redis.get("crash:players");
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * Save updated runtime bets list.
 */
export async function saveRuntimePlayers(players: RuntimeBet[]) {
  await redis.set("crash:players", JSON.stringify(players));
}

/**
 * Add a bet to runtime player list.
 */
export async function addRuntimeBet(bet: RuntimeBet) {
  const players = await getRuntimePlayers();
  players.push(bet);
  await saveRuntimePlayers(players);
}

/**
 * Update a bet as cashed out.
 */
export async function updateBetAsCashedOut(
  betId: string,
  multiplier: number,
  win: number
) {
  const players = await getRuntimePlayers();

  const updated = players.map((bet) => {
    if (bet.betId === betId) {
      return {
        ...bet,
        cashedOut: true,
        cashoutMultiplier: multiplier,
        win,
      };
    }
    return bet;
  });

  await saveRuntimePlayers(updated);
}

/**
 * Reset runtime bet list for next round.
 */
export async function clearRuntimeBets() {
  await redis.set("crash:players", JSON.stringify([]));
}

/**
 * Ensure redis keys exist on startup.
 */
export async function ensureRedisStructures() {
  const players = await redis.get("crash:players");
  if (!players) {
    await redis.set("crash:players", JSON.stringify([]));
  }
}
