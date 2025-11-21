"use client";

import { useWalletAuth } from "@/hooks/useWalletAuth";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

export default function Connect() {
  const { address, isConnected } = useAccount();
  const { login, token } = useWalletAuth();

  async function handleLogin() {
    try {
      const user = await login();
      console.log("Authenticated user:", user);
    } catch (err) {
      console.error(err);
    }
  }

  // 1) WALLET NOT CONNECTED → show wallet connect button only
  if (!isConnected) {
    return (
      <div className="p-3">
        <ConnectButton />
      </div>
    );
  }

  // 2) Wallet connected but NOT authenticated → show SIGN-IN button
  if (isConnected && !token) {
    return (
      <button
        onClick={handleLogin}
        className="bg-emerald-500 p-3 rounded-lg"
      >
        Sign-In With Wallet
      </button>
    );
  }

  // 3) Wallet connected + authenticated → show user
  return (
    <div className="text-white">
      Connected as {address}
    </div>
  );
}
