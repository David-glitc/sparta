import { NextRequest, NextResponse } from "next/server";
import { executeOrder } from "@/lib/store";
import { persistOrderToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { isMainnetStrictMode, verifySolanaTxSignature } from "@/lib/solana-verify";
import { OrderRequest } from "@/lib/types";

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
      mode: onChainVerified ? "solana-devnet" : (body.mode ?? "simulation"),
    });

    await persistOrderToD1({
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

    return NextResponse.json({ ...receipt, onChainVerified }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
