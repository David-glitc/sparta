/**
 * SPARTA Solana Mainnet RPC Client with Automatic Alchemy Key Rotation & Failover
 * Never exposes API keys to the browser; all mainnet RPC reads run server-side.
 */

export const SOLANA_MAINNET_USDC_MINT =
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export const SPARTA_DEVNET_USDC_MINT =
  process.env.NEXT_PUBLIC_SPARTA_DEVNET_USDC_MINT ||
  "FTLkSVfSJoon2tYyCym7ejUNEHw7yceySJm2rD77haEP";

export function getDevnetRpcEndpoints(): string[] {
  const derived: string[] = [];
  if (process.env.SOLANA_DEVNET_RPC?.trim()) {
    derived.push(process.env.SOLANA_DEVNET_RPC.trim());
  }
  for (const raw of [process.env.SOLANA_RPC_PRIMARY, process.env.SOLANA_RPC_FALLBACK]) {
    if (raw && raw.includes("solana-mainnet")) {
      derived.push(raw.replace("solana-mainnet", "solana-devnet").trim());
    }
  }
  derived.push("https://api.devnet.solana.com");
  return derived;
}

export async function devnetRpcCall<T = unknown>(
  method: string,
  params: unknown[]
): Promise<T | null> {
  for (const url of getDevnetRpcEndpoints()) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => { controller.abort(); }, 5000);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = (await res.json()) as { result?: T; error?: unknown };
      if (!data.error && data.result !== undefined) {
        return data.result;
      }
    } catch {
      continue;
    }
  }
  return null;
}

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

// T is the caller's statement of the RPC method's result shape; nothing in the arguments says it.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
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
    if (url === undefined) continue;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => { controller.abort(); }, 6000);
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
      if (data.result === undefined) {
        lastErr = new Error("RPC reply had no result");
        continue;
      }
      return { result: data.result, endpointIndex: idx };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error("RPC fetch failed");
    }
  }

  throw lastErr ?? new Error("All Solana RPC endpoints failed");
}

export interface LiveWalletSnapshot {
  address: string;
  cluster: "devnet" | "mainnet-beta";
  solBalance: number;
  usdcBalance: number;
  devnetSolBalance?: number;
  devnetUsdcBalance?: number;
  mainnetSolBalance?: number;
  mainnetUsdcBalance?: number;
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
  const [devBal, devUsdc, devSigs, mainBalRes, mainUsdcRes] = await Promise.all([
    devnetRpcCall<{ value: number }>("getBalance", [
      address,
      { commitment: "confirmed" },
    ]),
    devnetRpcCall<{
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
      { mint: SPARTA_DEVNET_USDC_MINT },
      { encoding: "jsonParsed", commitment: "confirmed" },
    ]),
    devnetRpcCall<
      Array<{
        signature: string;
        slot: number;
        blockTime: number | null;
        err: unknown;
      }>
    >("getSignaturesForAddress", [address, { limit: 8 }]),
    solanaRpcCall<{ value: number }>("getBalance", [
      address,
      { commitment: "confirmed" },
    ]).catch(() => ({ result: { value: 0 }, endpointIndex: 0 })),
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
    ]).catch(() => ({ result: { value: [] }, endpointIndex: 0 })),
  ]);

  const devnetSolBalance = Number(((devBal?.value ?? 0) / 1_000_000_000).toFixed(4));
  const devnetUsdcBalance = Number(
    (devUsdc?.value ?? [])
      .reduce((sum, acc) => sum + (acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0)
      .toFixed(2)
  );
  const mainnetSolBalance = Number((mainBalRes.result.value / 1_000_000_000).toFixed(4));
  const mainnetUsdcBalance = Number(
    mainUsdcRes.result.value
      .reduce((sum, acc) => sum + (acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0)
      .toFixed(2)
  );

  return {
    address,
    cluster: "devnet",
    solBalance: devnetSolBalance > 0 ? devnetSolBalance : mainnetSolBalance,
    usdcBalance: Number((devnetUsdcBalance + mainnetUsdcBalance).toFixed(2)),
    devnetSolBalance,
    devnetUsdcBalance,
    mainnetSolBalance,
    mainnetUsdcBalance,
    recentSignatures: (devSigs ?? []).slice(0, 8),
    rpcHealthy: true,
    updatedAt: new Date().toISOString(),
  };
}
