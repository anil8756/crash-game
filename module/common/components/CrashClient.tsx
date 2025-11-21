"use client";

import { useEffect, useState } from "react";
import io from "socket.io-client";
import { CrashCanvas } from "./CrashCanvas";
import { CrashHUD } from "./CrashHUD";
import { PlayersList } from "./PlayersList";
import { BetController } from "./BetController";
import Connect from "./Connect";

interface HistoryEntry {
  roundId: string;
  crashPoint: number;
  totalWagered: number;
  totalPaidOut: number;
}

interface PlayerBet {
  betId: string;
  userId: string;
  amount: number;
  autoCashoutAt?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number;
  win?: number;
}

let socketSingleton: ReturnType<typeof io> | null = null;

export function CrashClient() {
  const token = document.cookie
  .split("; ")
  .find((x) => x.startsWith("token="))
  ?.split("=")[1];
  const [balance, setBalance] = useState<number>(0);

  const [phase, setPhase] = useState("WAITING");
  const [multiplier, setMultiplier] = useState(1);
  const [round, setRound] = useState<any>(null);
  const [players, setPlayers] = useState<PlayerBet[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  const [startSound] = useState(() => new Audio("/sounds/start.mp3"));
  const [crashSound] = useState(() => new Audio("/sounds/crash.mp3"));
  const [cashoutSound] = useState(() => new Audio("/sounds/cashout.mp3"));

  // --------------------------
  // Load balance function
  // --------------------------
  async function fetchBalance() {
    try {
      const res = await fetch("/api/user/balance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        }
      });

      const json = await res.json();
      if (json.balance !== undefined) setBalance(json.balance);
    } catch (err) {
      console.error("Failed to load balance:", err);
    }
  }

  // --------------------------
  // Load balance on initial mount
  // --------------------------
  useEffect(() => {
    fetchBalance();
  }, []);

  // --------------------------
  // SOCKET IO SETUP
  // --------------------------
  useEffect(() => {
    if (!socketSingleton) {
      socketSingleton = io("http://localhost:3000", {
        path: "/api/socketio",
        transports: ["websocket"],
        timeout: 20000,
        reconnectionAttempts: 5,
      });
    }

    const socket = socketSingleton;

    // Round start event
    socket.on("ROUND_START", (data) => {
      setRound(data);
      setMultiplier(1);
      setPhase("BETTING");
      setPlayers([]);
      if (startSound) startSound.play().catch(() => {});
    });

    // Tick multiplier event
    socket.on("TICK", ({ multiplier }) => {
      setMultiplier(multiplier);
      setPhase("IN_PROGRESS");
    });

    // Crash event
    socket.on("CRASH", () => {
      setPhase("CRASHED");
      if (crashSound) crashSound.play().catch(() => {});
    });

    // Players update (live bets)
    socket.on("PLAYERS_UPDATE", ({ bets }) => {
      setPlayers(bets);
    });

    // Round result history
    socket.on("ROUND_RESULT", async (data) => {
      setHistory((prev) => [data, ...prev]);
      // refresh balance after round ends
      await fetchBalance();
    });

    // Server emitted balance changes (cashout, bet)
    // socket.on("BALANCE_UPDATE", ({ userId: uid, balance }) => {
    //   if (uid === userId) {
    //     setBalance(balance);
    //   }
    // });

    return () => {
      socket.off("ROUND_START");
      socket.off("TICK");
      socket.off("CRASH");
      socket.off("PLAYERS_UPDATE");
      socket.off("ROUND_RESULT");
      // socket.off("BALANCE_UPDATE");
    };
  }, [startSound, crashSound, cashoutSound]);

  // --------------------------
  // UI
  // --------------------------
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center p-6">
      
      {/* BALANCE UI */}
      <div className="text-2xl font-bold mb-4">
        Balance: <span className="text-green-400">${balance.toFixed(2)}</span>
      </div>
      <div>
        <Connect />
      </div>

      <div className="w-full max-w-4xl flex flex-col items-center">
        <CrashCanvas multiplier={multiplier} phase={phase} />

        <CrashHUD
          phase={phase}
          multiplier={multiplier}
          round={round}
          history={history}
        />

        <BetController
          phase={phase}
          multiplier={multiplier}
          currentRoundId={round?.roundId}
          onBalanceChange={fetchBalance}
        />

        <PlayersList bets={players} />
      </div>
    </div>
  );
}
