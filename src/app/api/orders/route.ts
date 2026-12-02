import { NextRequest, NextResponse } from "next/server";
import { executeOrder } from "@/lib/store";
import { persistOrderToD1 } from "@/lib/d1";
import { OrderRequest } from "@/lib/types";

export async function POST(req: NextRequest) {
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

    const receipt = executeOrder({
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
      mode: body.mode ?? "simulation",
    });

    void persistOrderToD1({
      id: receipt.orderId,
      idempotencyKey: receipt.idempotencyKey,
      marketId: receipt.marketId,
      outcome: receipt.outcome,
      amountUsd: receipt.notionalUsd,
      shares: receipt.shares,
      avgPrice: receipt.averagePrice,
      creatorHandle: receipt.creatorHandle,
      creatorFeeUsd: receipt.fees.creatorUsd,
      createdAt: receipt.createdAt,
    });

    return NextResponse.json(receipt, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
