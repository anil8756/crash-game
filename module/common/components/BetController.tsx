"use client";

import { useEffect, useState } from "react";

type GamePhase = "WAITING" | "BETTING" | "IN_PROGRESS" | "CRASHED" | string;

interface BetControllerProps {
  phase: GamePhase;
  multiplier: number;
  currentRoundId?: string;
  onBalanceChange?: () => void; // triggers parent balance reload
}

/**
 * BetController manages:
 * - Bet amount input
 * - Auto-cashout input
 * - Place bet during BETTING phase
 * - Cashout during IN_PROGRESS phase
 * - Displays errors & messages
 *
 * This component integrates with:
 *   POST /api/crash/bet
 *   POST /api/crash/cashout
 */
export function BetController({
  phase,
  multiplier,
  currentRoundId,
  onBalanceChange,
}: BetControllerProps) {
  const [betAmount, setBetAmount] = useState<number>(10);
  const [autoCashoutAt, setAutoCashoutAt] = useState<number | null>(2);

  const [placingBet, setPlacingBet] = useState(false);
  const [cashingOut, setCashingOut] = useState(false);

  const [activeBetId, setActiveBetId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const token = document.cookie
    .split("; ")
    .find((x) => x.startsWith("token="))
    ?.split("=")[1];

  // Reset bet UI on new round
  useEffect(() => {
    if (phase === "BETTING") {
      setActiveBetId(null);
      setError(null);
      setMessage(null);
      setCashingOut(false);
      setPlacingBet(false);
    }
  }, [phase, currentRoundId]);

  // Button conditions
  const canPlaceBet =
    phase === "BETTING" && !placingBet && !activeBetId;

  const canCashout =
    phase === "IN_PROGRESS" && !!activeBetId && !cashingOut;

  // Place bet handler
  async function handlePlaceBet() {
    try {
      setError(null);
      setMessage(null);

      if (betAmount <= 0) {
        setError("Bet amount must be greater than zero.");
        return;
      }

      if (autoCashoutAt !== null && autoCashoutAt < 1.01) {
        setError("Auto cashout must be at least 1.01x.");
        return;
      }

      setPlacingBet(true);

      const res = await fetch("/api/crash/bet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amount: betAmount,
          autoCashoutAt,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || "Failed to place bet.");
        return;
      }

      // Store betId to allow cashout
      setActiveBetId(data.betId);

      setMessage("Bet successfully placed.");

      // Notify parent that balance should re-fetch
      if (onBalanceChange) onBalanceChange();
    } catch (err: any) {
      setError(err?.message || "Unexpected error while placing bet.");
    } finally {
      setPlacingBet(false);
    }
  }

  // Cashout handler
  async function handleCashout() {
    if (!activeBetId) return;

    try {
      setError(null);
      setMessage(null);

      setCashingOut(true);

      const res = await fetch("/api/crash/cashout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          betId: activeBetId,
        }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setError(data.error || "Cashout failed.");
        return;
      }

      setMessage(
        `Cashed out at ${data.multiplier.toFixed(
          2
        )}x — Win: $${data.win.toFixed(2)}`
      );

      setActiveBetId(null);

      // Trigger a balance refresh in parent
      if (onBalanceChange) onBalanceChange();
    } catch (err: any) {
      setError(err?.message || "Unexpected error while cashing out.");
    } finally {
      setCashingOut(false);
    }
  }

  return (
    <div className="w-full max-w-4xl mt-4 bg-white/5 border border-white/10 rounded-xl p-4">
      {/* Layout container */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        {/* Bet Amount Section */}
        <div className="space-y-2">
          <div className="text-sm font-semibold opacity-80">Bet amount</div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              step={1}
              value={betAmount}
              onChange={(e) => setBetAmount(Number(e.target.value))}
              disabled={!canPlaceBet}
              className="bg-white/10 border border-white/20 rounded-lg px-3 py-2 w-32 text-sm focus:outline-none"
            />

            {/* Quick Amount Buttons */}
            <div className="flex gap-1">
              {[10, 50, 100, 250].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={!canPlaceBet}
                  onClick={() => setBetAmount(v)}
                  className="text-xs px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Auto Cashout Section */}
        <div className="space-y-2">
          <div className="text-sm font-semibold opacity-80">Auto cashout</div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              step={0.1}
              min={1.01}
              value={autoCashoutAt ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "") setAutoCashoutAt(null);
                else setAutoCashoutAt(Number(val));
              }}
              disabled={!canPlaceBet}
              className="bg-white/10 border border-white/20 rounded-lg px-3 py-2 w-32 text-sm focus:outline-none"
            />

            <button
              type="button"
              disabled={!canPlaceBet}
              onClick={() => setAutoCashoutAt(null)}
              className="text-xs px-2 py-1 rounded-md bg-white/10 hover:bg-white/20"
            >
              Clear
            </button>
          </div>

          <div className="text-[11px] opacity-60">
            Auto-cashout triggers when the server multiplier reaches this value.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col items-stretch gap-2 w-full md:w-auto">
          {/* Place Bet Button */}
          <button
            type="button"
            disabled={!canPlaceBet}
            onClick={handlePlaceBet}
            className={`w-full md:w-40 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              canPlaceBet
                ? "bg-emerald-500 hover:bg-emerald-600"
                : "bg-emerald-500/30 cursor-not-allowed"
            }`}
          >
            {placingBet
              ? "Placing..."
              : activeBetId
              ? "Bet placed"
              : phase === "BETTING"
              ? "Place bet"
              : "Waiting"}
          </button>

          {/* Cashout Button */}
          <button
            type="button"
            disabled={!canCashout}
            onClick={handleCashout}
            className={`w-full md:w-40 px-4 py-2 rounded-lg text-sm font-semibold transition ${
              canCashout
                ? "bg-amber-500 hover:bg-amber-600"
                : "bg-amber-500/30 cursor-not-allowed"
            }`}
          >
            {cashingOut
              ? "Cashing out..."
              : `Cashout @ ${multiplier.toFixed(2)}x`}
          </button>
        </div>
      </div>

      {/* STATUS MESSAGES */}
      <div className="mt-3 text-xs space-y-1 min-h-5">
        {error && <div className="text-red-400">{error}</div>}
        {message && !error && <div className="text-emerald-400">{message}</div>}
      </div>
    </div>
  );
}
