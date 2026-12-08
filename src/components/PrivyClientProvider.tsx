"use client";

import React from "react";
import { PrivyProvider } from "@privy-io/react-auth";
import { createSolanaRpc, createSolanaRpcSubscriptions } from "@solana/kit";

const PRIVY_APP_ID =
  process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmx7t625m00mf0glecnsk4dq2";

const DEVNET_HTTP =
  typeof window !== "undefined" && window.location?.origin
    ? `${window.location.origin}/api/solana/rpc`
    : process.env.NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com";
const DEVNET_WS =
  (process.env.NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL || "https://api.devnet.solana.com")
    .replace(/^https:/, "wss:")
    .replace(/^http:/, "ws:");

export function PrivyClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!PRIVY_APP_ID) {
    return <>{children}</>;
  }

  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        appearance: {
          theme: "light",
          accentColor: "#2563EB",
          logo: "https://sparta.kierkegaard.space/brand/2-logo-no-bg.png",
          walletChainType: "solana-only",
        },
        loginMethods: ["twitter", "google", "email", "wallet"],
        embeddedWallets: {
          solana: {
            createOnLogin: "users-without-wallets",
          },
        },
        solana: {
          rpcs: {
            "solana:devnet": {
              rpc: createSolanaRpc(DEVNET_HTTP),
              rpcSubscriptions: createSolanaRpcSubscriptions(DEVNET_WS),
            },
            "solana:mainnet": {
              rpc: createSolanaRpc("https://api.mainnet-beta.solana.com"),
              rpcSubscriptions: createSolanaRpcSubscriptions("wss://api.mainnet-beta.solana.com"),
            },
          },
        },
      }}
    >
      {children}
    </PrivyProvider>
  );
}
