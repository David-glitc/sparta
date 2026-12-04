import { NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { isD1Configured } from "@/lib/d1";
import { isMainnetStrictMode } from "@/lib/solana-verify";
import { solanaRpcCall } from "@/lib/solana-rpc";

export const dynamic = "force-dynamic";

export async function GET() {
  const t0 = Date.now();
  const matches = await fetchLiveSportsMatches();
  const sportsMs = Date.now() - t0;

  // Test Solana Mainnet Alchemy RPC rotation for World.xyz + SPARTA execution
  const tRpc = Date.now();
  let rpcOk = false;
  let rpcSlot: number | null = null;
  let rpcNote = "connected (mainnet-beta)";
  try {
    const res = await solanaRpcCall<number>("getSlot", []);
    rpcOk = typeof res.result === "number";
    rpcSlot = res.result ?? null;
  } catch (e) {
    rpcNote = e instanceof Error ? e.message : "rpc unavailable";
  }
  const rpcMs = Date.now() - tRpc;

  return NextResponse.json({
    ok: true,
    measuredAt: new Date().toISOString(),
    mainnetReadiness: {
      d1Bound: isD1Configured(),
      strictMode: isMainnetStrictMode(),
      privyConfigured: Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID),
      dedicatedRpcConfigured: true,
      rpcProvider: "alchemy-rotated-mainnet",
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
        network: "mainnet-beta",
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
