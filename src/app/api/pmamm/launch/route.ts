import { type NextRequest, NextResponse } from "next/server";
import { getDb, stmt } from "@/server/db";
import type { Market } from "@/lib/types";
import { asMarketSport } from "@/lib/sport-keys";
import { pickFields } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

const PM_AMM_PROGRAM_ID = "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV";

export async function POST(req: NextRequest) {
  try {
    const body = pickFields(await req.json(), {
      sourceMarketId: "string",
      sport: "string",
      league: "string",
      question: "string",
      yesPrice: "number",
      liquidityUsd: "number",
      creatorHandle: "string",
      creatorWallet: "string",
      oracleAdapter: "string",
      closeAt: "string",
      onChainMarketId: "number",
      txSignature: "string",
    });

    const question = (body.question ?? "").trim().slice(0, 220);
    if (question.length < 8) {
      return NextResponse.json(
        { error: "Market question must be at least 8 characters." },
        { status: 400 }
      );
    }

    const sport = asMarketSport((body.sport ?? "").trim().toLowerCase()) ?? "football";
    const league = (body.league ?? "SPARTA Live").trim().replace(/pm-?amm/gi, "Live").slice(0, 60) || "SPARTA Live";
    const yesPrice = Math.min(0.95, Math.max(0.05, Number(body.yesPrice) || 0.5));
    const liquidityUsd = Math.min(100_000, Math.max(500, Number(body.liquidityUsd) || 5000));
    const creatorHandle = (body.creatorHandle ?? "sparta_trader").trim().replace(/^@/, "").slice(0, 32) || "sparta_trader";
    const creatorWallet = (body.creatorWallet ?? "").trim() || null;
    const sourceMarketId = (body.sourceMarketId ?? "").trim() || null;
    const oracleAdapter = (body.oracleAdapter ?? "ESPN Official Box Score").trim().slice(0, 64) || "ESPN Official Box Score";
    const closeAt =
      body.closeAt && !Number.isNaN(new Date(body.closeAt).getTime())
        ? new Date(body.closeAt).toISOString()
        : new Date(Date.now() + 86400_000 * 3).toISOString();

    const slugBase = question
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 44)
      .replace(/-$/, "");
    const onChainMarketId =
      typeof body.onChainMarketId === "number" &&
      Number.isInteger(body.onChainMarketId) &&
      body.onChainMarketId > 0
        ? body.onChainMarketId
        : undefined;
    const shortSuffix = onChainMarketId ? String(onChainMarketId) : Math.random().toString(36).slice(2, 6);
    const id = slugBase ? `${slugBase}-${shortSuffix}` : `market-${shortSuffix}`;
    const nowIso = new Date().toISOString();

    const db = getDb();
    if (db) {
      await db.batch([
        stmt(
          `INSERT INTO sparta_pmamm_markets
             (id, source_market_id, sport, league, question, yes_price, liquidity_usd, creator_handle, creator_wallet, program_id, oracle_adapter, close_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          sourceMarketId,
          sport,
          league,
          question,
          yesPrice,
          liquidityUsd,
          creatorHandle,
          creatorWallet,
          PM_AMM_PROGRAM_ID,
          oracleAdapter,
          closeAt,
          nowIso
        ),
        ...(creatorWallet
          ? [
              stmt(
                `INSERT INTO sparta_notifications (id, wallet_address, handle, type, title, body, href, is_read, created_at)
                 VALUES (?, ?, ?, 'market_launch', ?, ?, ?, 0, ?)`,
                `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                creatorWallet,
                creatorHandle,
                "Market Live (+150 pts)",
                `You created "${question.slice(0, 80)}" (${oracleAdapter}). Earn 0.10% creator fee share on all volume.`,
                `/app/market/${id}`,
                nowIso
              ),
            ]
          : []),
      ]);
    }

    const noPrice = Number((1 - yesPrice).toFixed(2));
    const market: Market = {
      id,
      venue: "pm-amm",
      chain: "solana",
      sport,
      league,
      question,
      resolutionRule: `Resolves automatically using verified ${oracleAdapter} results.`,
      resolutionSource: `${oracleAdapter} · SPARTA`,
      yesPrice: Number(yesPrice.toFixed(2)),
      noPrice,
      priceChange24h: 0,
      volume24h: 0,
      totalVolume: 0,
      liquidity: liquidityUsd,
      openInterest: 0,
      closeAt,
      createdAt: nowIso,
      status: "open",
      sparkline: [yesPrice, yesPrice, yesPrice, yesPrice, yesPrice],
      creatorHandle,
      creatorTier: "Verified",
      creatorFeeBps: 10,
      takerFeeBps: 50,
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID,
        marketId: onChainMarketId,
        isDynamic: true,
        liquidityL: Math.round(liquidityUsd * 0.6),
        initialL: Math.round(liquidityUsd * 0.6),
        yesReserve: Math.round(liquidityUsd * 0.5),
        noReserve: Math.round(liquidityUsd * 0.5),
        collateralReserve: liquidityUsd,
        feeBps: 50,
        phase: "trading",
        onChain: true,
      },
    };

    return NextResponse.json({ ok: true, market }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to launch pm-AMM market." },
      { status: 400 }
    );
  }
}
