"use client";

import React from "react";
import { PrivyProvider } from "@privy-io/react-auth";

const PRIVY_APP_ID =
  process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmx7t625m00mf0glecnsk4dq2";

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
      }}
    >
      {children}
    </PrivyProvider>
  );
}
