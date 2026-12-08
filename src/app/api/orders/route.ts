import { type NextRequest, NextResponse } from "next/server";
import { executeOrder } from "@/lib/store";
import { findLiveMarketById, getAllLiveMarkets } from "@/lib/polymarket-live";
import { copyService } from "@/server/copy";
import { persistOrderToD1 } from "@/lib/d1";
import { getDb, stmt } from "@/server/db";
import { checkRateLimit } from "@/lib/rate-limit";
import type { OrderListItem } from "@/lib/api-responses";
import { isMainnetStrictMode, verifySolanaTxSignature } from "@/lib/solana-verify";
import { type OrderReceipt } from "@/lib/types";
import { pickFields } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

function isPlaceholderWallet(w: string): boolean {
  const trimmed = w.trim();
  return !trimmed || trimmed === "7xSP...9kR2" || trimmed.includes("...") || trimmed.length < 32;
}

export async function GET(req: NextRequest) {
  try {
    const rawWallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
    const rawHandle = req.nextUrl.searchParams.get("handle")?.trim().replace(/^@/, "") ?? "";
    const rawMarketId = req.nextUrl.searchParams.get("marketId")?.trim() ?? "";

    const validWallet = rawWallet && !isPlaceholderWallet(rawWallet) ? rawWallet : "";
    const validHandle = rawHandle && rawHandle !== "alex_sports" ? rawHandle : "";
    const validMarketId = rawMarketId.length > 0 && rawMarketId.length <= 100 ? rawMarketId : "";

    // Strictly scoped: never return global unscoped orders when neither wallet, handle, nor marketId is provided
    if (!validWallet && !validHandle && !validMarketId) {
      return NextResponse.json({ ok: true, count: 0, orders: [] });
    }

    const db = getDb();
    if (!db) {
      return NextResponse.json({ ok: true, count: 0, orders: [] });
    }

    // SELECT * rather than naming side: a database without d1/orders-side.sql has no side column,
    // and naming it would fail the query and hide every position. A missing side reads as a buy.
    // The app nets a wallet's positions from these rows, so the wallet query has to reach back to
    // its oldest open buy; 40 rows dropped older buys and understated what an active trader holds.
    const queryStmt = validWallet
      ? stmt(
          `SELECT id, market_id, outcome, side, order_type, limit_price, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, mode, tx_signature, created_at
           FROM sparta_orders
           WHERE wallet_address = ?
           ORDER BY created_at DESC
           LIMIT 1000`,
          validWallet
        )
      : validMarketId
        ? stmt(
            `SELECT id, market_id, outcome, side, order_type, limit_price, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, mode, tx_signature, created_at
             FROM sparta_orders
             WHERE market_id = ?
             ORDER BY created_at DESC
             LIMIT 20`,
            validMarketId
          )
        : stmt(
            `SELECT id, market_id, outcome, side, order_type, limit_price, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, mode, tx_signature, created_at
             FROM sparta_orders
             WHERE creator_handle = ?
             ORDER BY created_at DESC
             LIMIT 40`,
            validHandle
          );

    const rows = await db.all<{
      id: string;
      market_id: string;
      outcome: string;
      side: string | null;
      order_type: string | null;
      limit_price: number | null;
      amount_usd: number;
      shares: number;
      avg_price: number;
      creator_handle: string;
      creator_fee_usd: number;
      wallet_address: string | null;
      mode: string | null;
      tx_signature: string | null;
      created_at: string;
    }>(queryStmt);
    const markets = await getAllLiveMarkets();
    const marketMap = new Map(markets.map((m) => [m.id, m]));
    const orders: OrderListItem[] = rows.map((r) => {
      const mk = marketMap.get(r.market_id);
      return {
        id: r.id,
        marketId: r.market_id,
        marketQuestion: mk?.question ?? r.market_id,
        sport: mk?.sport ?? "football",
        outcome: r.outcome,
        side: r.side === "sell" ? "sell" : "buy",
        orderType: r.order_type === "limit" ? "limit" : "market",
        limitPrice: r.limit_price ?? undefined,
        amountUsd: r.amount_usd,
        shares: r.shares,
        avgPrice: r.avg_price,
        currentPrice:
          mk ? (r.outcome === "yes" ? mk.yesPrice : mk.noPrice) : r.avg_price,
        creatorHandle: r.creator_handle,
        creatorFeeUsd: r.creator_fee_usd,
        walletAddress: r.wallet_address ?? undefined,
        mode: r.mode ?? "solana-devnet",
        txSignature: r.tx_signature ?? undefined,
        createdAt: r.created_at,
      };
    });
    return NextResponse.json({ ok: true, count: orders.length, orders });
  } catch {
    return NextResponse.json({ ok: true, count: 0, orders: [] });
  }
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "orders", 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
  }

  try {
    const body = pickFields(await req.json(), {
      idempotencyKey: "string",
      marketId: "string",
      side: ["buy", "sell"],
      outcome: ["yes", "no"],
      type: ["market", "limit"],
      amountUsd: "number",
      limitPrice: "number",
      maxSlippageBps: "number",
      walletAddress: "string",
      txSignature: "string",
      mode: ["solana-devnet", "simulation"],
      traderHandle: "string",
    });
    const idempotencyKey =
      req.headers.get("Idempotency-Key") ||
      body.idempotencyKey ||
      `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (!body.marketId || !body.outcome || !body.amountUsd || body.amountUsd < 0) {
      return NextResponse.json(
        { error: "Missing required fields: marketId, outcome, amountUsd" },
        { status: 400 }
      );
    }

    // Mainnet Strict Guardrail: require real on-chain Solana signature when enabled
    let onChainVerified = false;
    if (isMainnetStrictMode()) {
      if (!body.txSignature) {
        return NextResponse.json(
          { error: "Mainnet strict mode requires a signed Solana transaction signature." },
          { status: 400 }
        );
      }
      const check = await verifySolanaTxSignature(body.txSignature);
      if (!check.verified) {
        return NextResponse.json(
          { error: check.error || "On-chain Solana transaction could not be verified." },
          { status: 400 }
        );
      }
      onChainVerified = true;
    } else if (body.txSignature) {
      const check = await verifySolanaTxSignature(body.txSignature);
      onChainVerified = check.verified;
    }

    const side = body.side === "sell" ? "sell" : "buy";
    const liveMarket = await findLiveMarketById(body.marketId);
    if (side === "sell") {
      const refusal = await refuseUncoveredSell({
        walletAddress: body.walletAddress,
        marketId: body.marketId,
        outcome: body.outcome,
        amountUsd: body.amountUsd,
        price: liveMarket ? (body.outcome === "no" ? liveMarket.noPrice : liveMarket.yesPrice) : undefined,
      });
      if (refusal) return NextResponse.json({ error: refusal }, { status: 400 });
    }

    const receipt = executeOrder(
      {
        idempotencyKey,
        marketId: body.marketId,
        side,
        outcome: body.outcome,
        type: body.type ?? "market",
        amountUsd: body.amountUsd,
        limitPrice: body.limitPrice,
        maxSlippageBps: body.maxSlippageBps ?? 100,
        walletAddress: body.walletAddress,
        txSignature: body.txSignature,
        mode: onChainVerified ? "solana-devnet" : (body.mode ?? "simulation"),
      },
      liveMarket
    );

    await persistOrderToD1({
      id: receipt.orderId,
      idempotencyKey: receipt.idempotencyKey,
      marketId: receipt.marketId,
      outcome: receipt.outcome,
      side: receipt.side,
      orderType: body.type === "limit" ? "limit" : "market",
      limitPrice: body.limitPrice,
      amountUsd: receipt.notionalUsd,
      shares: receipt.shares,
      avgPrice: receipt.averagePrice,
      creatorHandle: receipt.creatorHandle,
      creatorFeeUsd: receipt.fees.creatorUsd,
      walletAddress: body.walletAddress && !isPlaceholderWallet(body.walletAddress) ? body.walletAddress : undefined,
      mode: receipt.mode,
      txSignature: receipt.txSignature,
      createdAt: receipt.createdAt,
    });

    const copiesFilled = body.traderHandle ? await mirrorToCopiers(body.traderHandle, receipt) : 0;

    return NextResponse.json({ ...receipt, onChainVerified, copiesFilled }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// A sell may only close shares the wallet holds: bought minus already sold, per market and
// outcome. Returns why the sell is refused, or null when it is covered. With no database (local
// dev without D1) nothing was ever stored, so there is nothing to check against and it passes.
async function refuseUncoveredSell(o: {
  walletAddress?: string;
  marketId: string;
  outcome: string;
  amountUsd: number;
  price?: number;
}): Promise<string | null> {
  if (!o.walletAddress || isPlaceholderWallet(o.walletAddress)) {
    return "Sign in with your Solana wallet to sell shares.";
  }
  const db = getDb();
  if (!db) return null;

  // SELECT * so a database without d1/orders-side.sql still answers; rows without side are buys.
  const rows = await db.all<{ shares: number; side?: string | null }>(
    stmt(
      `SELECT * FROM sparta_orders WHERE wallet_address = ? AND market_id = ? AND outcome = ?`,
      o.walletAddress,
      o.marketId,
      o.outcome
    )
  );
  const held = rows.reduce((sum, r) => sum + (r.side === "sell" ? -1 : 1) * r.shares, 0);
  const wanted = o.amountUsd / Math.max(o.price ?? 0.5, 0.01);
  // 1% slack for the price moving between the quote the user saw and this check.
  if (wanted > held + 0.01 * Math.max(held, 1)) {
    return held <= 0.001
      ? `You hold no ${o.outcome.toUpperCase()} shares in this market to sell.`
      : `You hold ${held.toFixed(2)} ${o.outcome.toUpperCase()} shares; this sell needs ${wanted.toFixed(2)}.`;
  }

  return null;
}

// Copying is a side effect of the leader's order: if it fails, the leader's fill still stands.
async function mirrorToCopiers(traderHandle: string, receipt: OrderReceipt): Promise<number> {
  const market = await findLiveMarketById(receipt.marketId);
  if (!market) return 0;
  try {
    return await copyService().onLeaderFill({
      order: {
        orderId: receipt.orderId,
        traderHandle,
        marketId: receipt.marketId,
        marketQuestion: market.question,
        side: receipt.side,
        outcome: receipt.outcome,
        amountUsd: receipt.notionalUsd,
        price: receipt.averagePrice,
        createdAt: receipt.createdAt,
      },
      marketPrice: receipt.outcome === "yes" ? market.yesPrice : market.noPrice,
      takerFeeBps: market.takerFeeBps,
    });
  } catch (err) {
    console.error("copy mirror failed", err);

    return 0;
  }
}
