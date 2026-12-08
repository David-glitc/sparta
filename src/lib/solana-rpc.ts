/**
 * SPARTA Solana Mainnet RPC Client with Automatic Alchemy Key Rotation & Failover
 * Never exposes API keys to the browser; all mainnet RPC reads run server-side.
 */

import { type Reader, arrayOf, asRecord, field, isRecord, optionalNumber, optionalString } from "@/lib/json-guards";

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

/**
 * Calls a devnet RPC method, trying each endpoint in turn. `read` checks the method's result; an
 * endpoint whose reply fails the check is skipped like one that errored. null when all fail.
 */
export async function devnetRpcCall<T>(method: string, params: unknown[], read: Reader<T>): Promise<T | null> {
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
      const data = asRecord(await res.json());
      const result = data.error === undefined ? read(data.result) : undefined;
      if (result !== undefined) return result;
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

/**
 * Calls a mainnet RPC method, rotating through the configured endpoints. `read` checks the method's
 * result; a reply that fails the check counts as a failed endpoint. Throws when every endpoint fails.
 */
export async function solanaRpcCall<T>(
  method: string,
  params: unknown[],
  read: Reader<T>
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
      const data = asRecord(await res.json());
      if (data.error !== undefined) {
        lastErr = new Error(optionalString(field(data.error, "message")) || "RPC error");
        continue;
      }
      const result = read(data.result);
      if (result === undefined) {
        lastErr = new Error("RPC reply had no result of the expected shape");
        continue;
      }
      return { result, endpointIndex: idx };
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

/** getSlot: the current slot. */
export const readSlot: Reader<number> = optionalNumber;

/** getBalance: lamports, in `value`. */
export function readLamports(result: unknown): number | undefined {
  return optionalNumber(field(result, "value"));
}

/** getTokenAccountsByOwner with jsonParsed encoding: each account's UI amount (0 when it has none). */
export function readTokenUiAmounts(result: unknown): number[] | undefined {
  const accounts = field(result, "value");
  if (!Array.isArray(accounts)) return undefined;
  return accounts.map(
    (acc) => optionalNumber(field(acc, "account", "data", "parsed", "info", "tokenAmount", "uiAmount")) ?? 0
  );
}

/** getSignaturesForAddress: the signatures with a slot; entries missing either are dropped. */
export function readSignatures(result: unknown): LiveWalletSnapshot["recentSignatures"] | undefined {
  if (!Array.isArray(result)) return undefined;
  return arrayOf(result, (entry) => {
    if (!isRecord(entry)) return undefined;
    const signature = optionalString(entry.signature);
    const slot = optionalNumber(entry.slot);
    if (signature === undefined || slot === undefined) return undefined;
    return { signature, slot, blockTime: optionalNumber(entry.blockTime) ?? null, err: entry.err ?? null };
  });
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

export async function fetchLiveSolanaWallet(
  address: string
): Promise<LiveWalletSnapshot> {
  const [devLamports, devUsdc, devSigs, mainLamports, mainUsdc] = await Promise.all([
    devnetRpcCall("getBalance", [address, { commitment: "confirmed" }], readLamports),
    devnetRpcCall(
      "getTokenAccountsByOwner",
      [address, { mint: SPARTA_DEVNET_USDC_MINT }, { encoding: "jsonParsed", commitment: "confirmed" }],
      readTokenUiAmounts
    ),
    devnetRpcCall("getSignaturesForAddress", [address, { limit: 8 }], readSignatures),
    solanaRpcCall("getBalance", [address, { commitment: "confirmed" }], readLamports)
      .then((r) => r.result)
      .catch(() => 0),
    solanaRpcCall(
      "getTokenAccountsByOwner",
      [address, { mint: SOLANA_MAINNET_USDC_MINT }, { encoding: "jsonParsed", commitment: "confirmed" }],
      readTokenUiAmounts
    )
      .then((r) => r.result)
      .catch((): number[] => []),
  ]);

  const devnetSolBalance = Number(((devLamports ?? 0) / 1_000_000_000).toFixed(4));
  const devnetUsdcBalance = Number(sum(devUsdc ?? []).toFixed(2));
  const mainnetSolBalance = Number((mainLamports / 1_000_000_000).toFixed(4));
  const mainnetUsdcBalance = Number(sum(mainUsdc).toFixed(2));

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
