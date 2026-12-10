import { type NextRequest, NextResponse } from "next/server";
import { getSpartaState } from "@/lib/store";
import { persistTipToD1 } from "@/lib/d1";
import { getDb, stmt } from "@/server/db";
import { asRecord, optionalString } from "@/lib/json-guards";
import { verifySolanaTxSignature } from "@/lib/solana-verify";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function cleanHandle(raw: unknown): string {
  return (optionalString(raw) ?? "").trim().replace(/^@/, "").toLowerCase();
}

/**
 * Resolve the Devnet wallet a handle trades from, using their most recent order.
 * Returns null when the handle has never traded, so the client can say so instead of faking a tip.
 */
async function walletForHandle(handle: string): Promise<string | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = await db.all<{ wallet_address: string | null }>(
      stmt(
        `SELECT o.wallet_address AS wallet_address
           FROM trader_orders t
           JOIN sparta_orders o ON o.id = t.order_id
          WHERE LOWER(t.trader_handle) = ? AND o.wallet_address IS NOT NULL
          ORDER BY t.created_at DESC
          LIMIT 1`,
        handle
      )
    );
    const wallet = rows[0]?.wallet_address ?? null;
    return wallet && BASE58.test(wallet) ? wallet : null;
  } catch {
    return null;
  }
}

/** GET /api/tips?handle=x → the wallet to pay, or `walletKnown: false`. */
export async function GET(req: NextRequest) {
  const handle = cleanHandle(req.nextUrl.searchParams.get("handle"));
  if (!handle) {
    return NextResponse.json({ error: "Say who the tip is for." }, { status: 400 });
  }
  const wallet = await walletForHandle(handle);
  return NextResponse.json({ handle, walletKnown: wallet !== null, wallet });
}

/** POST /api/tips records a tip that has already been signed and broadcast on Solana Devnet. */
export async function POST(req: NextRequest) {
  try {
    const body = asRecord(await req.json());
    const toHandle = cleanHandle(body.toHandle);
    const amount = Number(body.amount);
    const token = body.token === "SOL" ? "SOL" : "USDC";
    const txSignature = optionalString(body.txSignature)?.trim() ?? "";
    const fromWallet = optionalString(body.fromWallet)?.trim();
    const toWallet = optionalString(body.toWallet)?.trim();
    const postId = optionalString(body.postId)?.trim();

    if (!toHandle) {
      return NextResponse.json({ error: "Say who the tip is for." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Tip amount must be positive." }, { status: 400 });
    }
    if (!/^[1-9A-HJ-NP-Za-km-z]{80,100}$/.test(txSignature)) {
      return NextResponse.json(
        { error: "Tips are paid on-chain. Sign the transaction first." },
        { status: 400 }
      );
    }

    const check = await verifySolanaTxSignature(txSignature);
    if (!check.verified) {
      return NextResponse.json(
        { error: check.error ?? "That transaction isn't confirmed on Solana Devnet yet." },
        { status: 422 }
      );
    }

    const state = getSpartaState();
    const nowIso = new Date().toISOString();
    const tipId = `tip_${Date.now().toString(36)}`;
    await persistTipToD1({
      id: tipId,
      toHandle,
      amount,
      token,
      txSignature,
      fromWallet,
      toWallet,
      postId,
      createdAt: nowIso,
    });

    state.alerts.unshift({
      id: tipId,
      type: "fill",
      title: `Tip sent to @${toHandle}`,
      body: `You tipped ${amount} ${token} to @${toHandle}.`,
      priority: "normal",
      createdAt: nowIso,
      read: false,
    });

    return NextResponse.json(
      { ok: true, toHandle, amount, token, txSignature, createdAt: nowIso },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Tip failed." }, { status: 400 });
  }
}
