import { NextRequest, NextResponse } from "next/server";
import { executeOrder } from "@/lib/store";
import { findLiveMarketById, getAllLiveMarkets } from "@/lib/polymarket-live";
import { copyService } from "@/server/copy";
import { persistOrderToD1 } from "@/lib/d1";
import { getDb, stmt } from "@/server/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { isMainnetStrictMode, verifySolanaTxSignature } from "@/lib/solana-verify";
import { OrderReceipt, OrderRequest } from "@/lib/types";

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

    const db = await getDb();
    if (!db) {
      return NextResponse.json({ ok: true, count: 0, orders: [] });
    }

    const queryStmt = validWallet
      ? stmt(
          `SELECT id, market_id, outcome, side, order_type, limit_price, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, mode, tx_signature, created_at
           FROM sparta_orders
           WHERE wallet_address = ?
           ORDER BY created_at DESC
           LIMIT 40`,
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
    const orders = rows.map((r) => {
      const mk = marketMap.get(r.market_id);
      return {
        id: r.id,
        marketId: r.market_id,
        marketQuestion: mk?.question ?? r.market_id,
        sport: mk?.sport ?? "football",
        outcome: r.outcome,
        side: r.side === "sell" ? "sell" : "buy",
        orderType: r.order_type === "limit" ? "limit" : "market",
        limitPrice: r.limit_price != null ? Number(r.limit_price) : undefined,
        amountUsd: Number(r.amount_usd),
        shares: Number(r.shares),
        avgPrice: Number(r.avg_price),
        currentPrice:
          mk ? (r.outcome === "yes" ? mk.yesPrice : mk.noPrice) : Number(r.avg_price),
        creatorHandle: r.creator_handle,
        creatorFeeUsd: Number(r.creator_fee_usd),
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
    const body = (await req.json()) as Partial<OrderRequest>;
    const idempotencyKey =
      req.headers.get("Idempotency-Key") ||
      body.idempotencyKey ||
      `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (!body.marketId || !body.outcome || !body.amountUsd) {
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

    const liveMarket = await findLiveMarketById(body.marketId);
    const receipt = executeOrder(
      {
        idempotencyKey,
        marketId: body.marketId,
        side: body.side ?? "buy",
        outcome: body.outcome,
        type: body.type ?? "market",
        amountUsd: Number(body.amountUsd),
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

    const copiesFilled = body.traderHandle ? await mirrorToCopiers(String(body.traderHandle), receipt) : 0;

    return NextResponse.json({ ...receipt, onChainVerified, copiesFilled }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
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
