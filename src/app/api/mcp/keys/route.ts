import { type NextRequest, NextResponse } from "next/server";
import { asRecord } from "@/lib/json-guards";
import { sanitizeUntrustedText, sha256Hex } from "@/lib/mcp-security";
import { getDb, stmt } from "@/server/db";

export const dynamic = "force-dynamic";

const DEFAULT_SCOPES = "read,stage_orders,approve_orders";

function randomHex(byteLength: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(byteLength)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function isValidWalletParam(wallet: string): boolean {
  const trimmed = wallet.trim();
  return trimmed.length >= 32 && trimmed.length <= 64 && !trimmed.includes("...");
}

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
  if (!isValidWalletParam(wallet)) {
    return NextResponse.json(
      { ok: false, error: "Valid wallet address (length >= 32) is required." },
      { status: 400 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({
      ok: true,
      d1Connected: false,
      keys: [],
      pendingIntents: [],
    });
  }

  try {
    const [keyRows, intentRows] = await Promise.all([
      db.all<{
        id: string;
        label: string;
        key_prefix: string;
        scopes: string;
        created_at: string;
        last_used_at: string | null;
      }>(
        stmt(
          `SELECT id, label, key_prefix, scopes, created_at, last_used_at
           FROM sparta_mcp_keys
           WHERE wallet_address = ? AND revoked_at IS NULL
           ORDER BY created_at DESC`,
          wallet
        )
      ),
      db.all<{
        id: string;
        wallet_address: string;
        market_id: string;
        market_question: string;
        side: string;
        outcome: string;
        limit_price: number;
        amount_usd: number;
        max_shares: number;
        status: string;
        agent_name: string | null;
        created_at: string;
        expires_at: string;
      }>(
        stmt(
          `SELECT id, wallet_address, market_id, market_question, side, outcome, limit_price, amount_usd, max_shares, status, agent_name, created_at, expires_at
           FROM sparta_order_intents
           WHERE wallet_address = ? AND status = 'PENDING_APPROVAL'
           ORDER BY created_at DESC
           LIMIT 25`,
          wallet
        )
      ),
    ]);

    const keys = keyRows.map((row) => ({
      id: row.id,
      label: row.label,
      keyPrefix: row.key_prefix,
      scopes: row.scopes,
      createdAt: row.created_at,
      lastUsedAt: row.last_used_at ?? null,
    }));

    const pendingIntents = intentRows.map((row) => ({
      id: row.id,
      walletAddress: row.wallet_address,
      marketId: row.market_id,
      marketQuestion: row.market_question,
      side: row.side,
      outcome: row.outcome,
      limitPrice: row.limit_price,
      amountUsd: row.amount_usd,
      maxShares: row.max_shares,
      status: row.status,
      agentName: row.agent_name ?? "mcp-agent",
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }));

    return NextResponse.json({ ok: true, keys, pendingIntents });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load MCP keys";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = asRecord(await req.json());
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, error: "D1 database unavailable." }, { status: 503 });
  }

  const action =
    typeof body.action === "string" && body.action.trim()
      ? body.action.trim().toLowerCase()
      : "create";

  if (action === "approve_intent") {
    const walletAddress =
      typeof body.walletAddress === "string" ? body.walletAddress.trim() : "";
    const intentId = typeof body.intentId === "string" ? body.intentId.trim() : "";

    if (!isValidWalletParam(walletAddress) || !intentId) {
      return NextResponse.json(
        { ok: false, error: "walletAddress and intentId are required." },
        { status: 400 }
      );
    }

    const rows = await db.all<{
      id: string;
      wallet_address: string;
      status: string;
      expires_at: string;
    }>(
      stmt(
        `SELECT id, wallet_address, status, expires_at
         FROM sparta_order_intents
         WHERE id = ? AND wallet_address = ?
         LIMIT 1`,
        intentId,
        walletAddress
      )
    );

    const intent = rows.at(0);
    if (!intent) {
      return NextResponse.json(
        { ok: false, error: "Order intent not found for this wallet." },
        { status: 404 }
      );
    }
    if (intent.status !== "PENDING_APPROVAL") {
      return NextResponse.json(
        { ok: false, error: `Order intent is already ${intent.status}.` },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    if (new Date(intent.expires_at).getTime() < Date.now()) {
      await db.batch([
        stmt(
          `UPDATE sparta_order_intents
           SET status = 'EXPIRED', resolved_at = ?
           WHERE id = ? AND wallet_address = ?`,
          nowIso,
          intentId,
          walletAddress
        ),
      ]);
      return NextResponse.json(
        { ok: false, error: "Order intent has expired." },
        { status: 410 }
      );
    }

    await db.batch([
      stmt(
        `UPDATE sparta_order_intents
         SET status = 'APPROVED', resolved_at = ?
         WHERE id = ? AND wallet_address = ?`,
        nowIso,
        intentId,
        walletAddress
      ),
    ]);

    return NextResponse.json({ ok: true, status: "APPROVED", resolvedAt: nowIso });
  }

  if (action === "reject_intent") {
    const walletAddress =
      typeof body.walletAddress === "string" ? body.walletAddress.trim() : "";
    const intentId = typeof body.intentId === "string" ? body.intentId.trim() : "";

    if (!isValidWalletParam(walletAddress) || !intentId) {
      return NextResponse.json(
        { ok: false, error: "walletAddress and intentId are required." },
        { status: 400 }
      );
    }

    const rows = await db.all<{ id: string; status: string }>(
      stmt(
        `SELECT id, status
         FROM sparta_order_intents
         WHERE id = ? AND wallet_address = ?
         LIMIT 1`,
        intentId,
        walletAddress
      )
    );

    const intent = rows.at(0);
    if (!intent) {
      return NextResponse.json(
        { ok: false, error: "Order intent not found for this wallet." },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    await db.batch([
      stmt(
        `UPDATE sparta_order_intents
         SET status = 'REJECTED', resolved_at = ?
         WHERE id = ? AND wallet_address = ?`,
        nowIso,
        intentId,
        walletAddress
      ),
    ]);

    return NextResponse.json({ ok: true, status: "REJECTED", resolvedAt: nowIso });
  }

  if (action !== "create") {
    return NextResponse.json(
      { ok: false, error: `Unsupported action '${action}'.` },
      { status: 400 }
    );
  }

  const walletAddress =
    typeof body.walletAddress === "string" ? body.walletAddress.trim() : "";
  const rawHandle =
    typeof body.handle === "string" ? body.handle.trim().replace(/^@/, "") : "";
  const handle = rawHandle || `trader_${walletAddress.slice(0, 6).toLowerCase()}`;
  const label =
    sanitizeUntrustedText(
      typeof body.label === "string" ? body.label : "Personal AI Agent",
      48
    ) || "Personal AI Agent";

  if (!isValidWalletParam(walletAddress)) {
    return NextResponse.json(
      { ok: false, error: "Valid walletAddress (length >= 32) is required." },
      { status: 400 }
    );
  }

  const rawKey = `sparta_sk_${randomHex(24)}`;
  const keyHash = await sha256Hex(rawKey);
  const keyPrefix = rawKey.slice(0, 14);
  const id = `mcpk_${Date.now().toString(36)}_${randomHex(4)}`;
  const createdAt = new Date().toISOString();

  try {
    await db.batch([
      stmt(
        `INSERT INTO sparta_mcp_keys (id, wallet_address, handle, label, key_prefix, key_hash, scopes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        walletAddress,
        handle,
        label,
        keyPrefix,
        keyHash,
        DEFAULT_SCOPES,
        createdAt
      ),
    ]);

    return NextResponse.json(
      {
        ok: true,
        apiKey: rawKey,
        key: {
          id,
          label,
          keyPrefix,
          scopes: DEFAULT_SCOPES,
          createdAt,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create MCP key";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";

  if (!id || !isValidWalletParam(wallet)) {
    return NextResponse.json(
      { ok: false, error: "Valid id and wallet query parameters are required." },
      { status: 400 }
    );
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: false, error: "D1 database unavailable." }, { status: 503 });
  }

  try {
    const nowIso = new Date().toISOString();
    await db.batch([
      stmt(
        `UPDATE sparta_mcp_keys
         SET revoked_at = ?
         WHERE id = ? AND wallet_address = ?`,
        nowIso,
        id,
        wallet
      ),
    ]);

    return NextResponse.json({ ok: true, revoked: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to revoke MCP key";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
