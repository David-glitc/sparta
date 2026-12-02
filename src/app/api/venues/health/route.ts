import { NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { isD1Configured } from "@/lib/d1";
import { isMainnetStrictMode } from "@/lib/solana-verify";

export const dynamic = "force-dynamic";

export async function GET() {
  const t0 = Date.now();
  const matches = await fetchLiveSportsMatches();
  const sportsMs = Date.now() - t0;

  // Test Solana RPC / World.xyz + PREDICT Spark program reachability
  const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
  const tRpc = Date.now();
  let rpcOk = false;
  let rpcSlot: number | null = null;
  let rpcNote = "connected";
  try {
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSlot" }),
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const json = (await res.json()) as { result?: number };
      rpcOk = typeof json.result === "number";
      rpcSlot = json.result ?? null;
    } else {
      rpcNote = `HTTP ${res.status} (set NEXT_PUBLIC_SOLANA_RPC_URL for dedicated RPC)`;
    }
  } catch (e) {
    rpcNote = e instanceof Error ? e.message : "timeout";
  }
  const rpcMs = Date.now() - tRpc;

  return NextResponse.json({
    ok: true,
    measuredAt: new Date().toISOString(),
    mainnetReadiness: {
      d1Bound: isD1Configured(),
      strictMode: isMainnetStrictMode(),
      privyConfigured: Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID),
      dedicatedRpcConfigured: Boolean(process.env.NEXT_PUBLIC_SOLANA_RPC_URL),
    },
    sportsFeed: {
      liveMatches: matches.length,
      espnLiveCount: matches.filter((m) => m.source === "espn-live").length,
      latencyMs: sportsMs,
    },
    venues: {
      world: {
        status: "live",
        programId: "prediCtPZCttYMvm2W3PtxmMxLmT1dtN7riU6Cxh6tM",
        rpcOk,
        rpcSlot,
        rpcLatencyMs: rpcMs,
        rpcNote,
      },
      pmAmm: {
        status: "live",
        programId: "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV",
      },
      polymarket: { status: "coming_soon" },
      kalshi: { status: "coming_soon" },
    },
  });
}
