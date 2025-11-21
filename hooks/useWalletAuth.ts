"use client";

import { useAccount, useSignMessage } from "wagmi";
import { useEffect, useState } from "react";
import { SiweMessage } from "siwe";

export function useWalletAuth() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();

  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Load token from cookies on refresh
  useEffect(() => {
    const cookieToken = document.cookie
      .split("; ")
      .find((row) => row.startsWith("token="))
      ?.split("=")[1];

    if (cookieToken) {
      setToken(cookieToken);
    }

    setLoading(false);
  }, []);

  async function login() {
    if (!address) throw new Error("Wallet not connected");

    // 1. Request nonce
    const nonceRes = await fetch("/api/auth/nonce");
    const { nonce } = await nonceRes.json();

    // 2. Create SIWE message
    const domain = window.location.host;
    const origin = window.location.origin;

    const siwe = new SiweMessage({
      domain,
      address,
      statement: "Sign in to authenticate.",
      uri: origin,
      version: "1",
      chainId: 1,
      nonce,
    });

    const message = siwe.prepareMessage();

    // 3. Sign SIWE message
    const signature = await signMessageAsync({ message });

    // 4. Verify signature with server
    const verifyRes = await fetch("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ address, message, signature }),
      headers: { "Content-Type": "application/json" },
    });

    const data = await verifyRes.json();

    if (data.token) {
      // Store token in cookie
      document.cookie = `token=${data.token}; path=/; max-age=2592000`;
      setToken(data.token);
      return data.user;
    }

    throw new Error(data.error || "Login failed");
  }

  return { address, isConnected, login, token, loading };
}
