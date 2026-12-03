/**
 * SPARTA Solana Mainnet RPC Client with Automatic Alchemy Key Rotation & Failover
 * Never exposes API keys to the browser; all mainnet RPC reads run server-side.
 */

export const SOLANA_MAINNET_USDC_MINT =
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

let rrIndex = 0;

function getRpcEndpoints(): string[] {
  const list = [
    process.env.SOLANA_RPC_PRIMARY,
    process.env.SOLANA_RPC_FALLBACK,
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL,
  ].filter((u): u is string => Boolean(u && u.trim()));

  if (list.length === 0) {
    return ["https://api.mainnet-beta.solana.com"];
  }
  return list;
}

export async function solanaRpcCall<T = unknown>(
  method: string,
  params: unknown[]
): Promise<{ result: T; endpointIndex: number }> {
  const endpoints = getRpcEndpoints();
  const start = rrIndex % endpoints.length;
  rrIndex = (rrIndex + 1) % endpoints.length;

  let lastErr: Error | null = null;
  for (let offset = 0; offset < endpoints.length; offset++) {
    const idx = (start + offset) % endpoints.length;
    const url = endpoints[idx];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        lastErr = new Error(`RPC HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { result?: T; error?: { message?: string } };
      if (data.error) {
        lastErr = new Error(data.error.message || "RPC error");
        continue;
      }
      return { result: data.result as T, endpointIndex: idx };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error("RPC fetch failed");
    }
  }

  throw lastErr ?? new Error("All Solana RPC endpoints failed");
}

export interface LiveWalletSnapshot {
  address: string;
  cluster: "mainnet-beta";
  solBalance: number;
  usdcBalance: number;
  recentSignatures: Array<{
    signature: string;
    slot: number;
    blockTime: number | null;
    err: unknown;
  }>;
  rpcHealthy: boolean;
  updatedAt: string;
}

export async function fetchLiveSolanaWallet(
  address: string
): Promise<LiveWalletSnapshot> {
  const [balRes, usdcRes, sigRes] = await Promise.all([
    solanaRpcCall<{ value: number }>("getBalance", [
      address,
      { commitment: "confirmed" },
    ]),
    solanaRpcCall<{
      value: Array<{
        account?: {
          data?: {
            parsed?: {
              info?: { tokenAmount?: { uiAmount?: number | null } };
            };
          };
        };
      }>;
    }>("getTokenAccountsByOwner", [
      address,
      { mint: SOLANA_MAINNET_USDC_MINT },
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]),
    solanaRpcCall<
      Array<{
        signature: string;
        slot: number;
        blockTime: number | null;
        err: unknown;
      }>
    >("getSignaturesForAddress", [address, { limit: 8 }]),
  ]);

  const lamports = balRes.result?.value ?? 0;
  const solBalance = Number((lamports / 1_000_000_000).toFixed(4));
  const usdcAccounts = usdcRes.result?.value ?? [];
  const usdcBalance = Number(
    usdcAccounts
      .reduce(
        (sum, acc) =>
          sum + (acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0),
        0
      )
      .toFixed(2)
  );

  return {
    address,
    cluster: "mainnet-beta",
    solBalance,
    usdcBalance,
    recentSignatures: (sigRes.result ?? []).slice(0, 8),
    rpcHealthy: true,
    updatedAt: new Date().toISOString(),
  };
}
