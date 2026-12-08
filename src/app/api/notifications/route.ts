import { type NextRequest, NextResponse } from "next/server";
import { getDb, stmt } from "@/server/db";
import { pickFields } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
  const handle = req.nextUrl.searchParams.get("handle")?.trim().replace(/^@/, "") ?? "";
  if (!wallet && !handle) {
    return NextResponse.json({ ok: true, unreadCount: 0, notifications: [] });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({ ok: true, unreadCount: 0, notifications: [] });
  }

  try {
    const rows = await db.all<{
      id: string;
      wallet_address: string;
      handle: string | null;
      type: string;
      title: string;
      body: string;
      href: string | null;
      is_read: number;
      created_at: string;
    }>(
      wallet
        ? stmt(
            `SELECT id, wallet_address, handle, type, title, body, href, is_read, created_at
             FROM sparta_notifications
             WHERE wallet_address = ?
             ORDER BY created_at DESC
             LIMIT 30`,
            wallet
          )
        : stmt(
            `SELECT id, wallet_address, handle, type, title, body, href, is_read, created_at
             FROM sparta_notifications
             WHERE handle = ?
             ORDER BY created_at DESC
             LIMIT 30`,
            handle
          )
    );

    const notifications = rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      body: r.body,
      href: r.href ?? undefined,
      read: r.is_read === 1,
      createdAt: r.created_at,
    }));
    const unreadCount = notifications.filter((n) => !n.read).length;

    return NextResponse.json({ ok: true, unreadCount, notifications });
  } catch {
    return NextResponse.json({ ok: true, unreadCount: 0, notifications: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = pickFields(await req.json(), {
      action: ["create", "mark_read"],
      walletAddress: "string",
      handle: "string",
      type: "string",
      title: "string",
      body: "string",
      href: "string",
    });

    const wallet = (body.walletAddress ?? "").trim();
    const db = getDb();
    if (!db || !wallet) {
      return NextResponse.json({ ok: true });
    }

    if (body.action === "mark_read") {
      await db.batch([
        stmt(`UPDATE sparta_notifications SET is_read = 1 WHERE wallet_address = ?`, wallet),
      ]);
      return NextResponse.json({ ok: true, markedRead: true });
    }

    const id = `notif_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    await db.batch([
      stmt(
        `INSERT INTO sparta_notifications (id, wallet_address, handle, type, title, body, href, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        id,
        wallet,
        (body.handle ?? "").trim().replace(/^@/, "") || null,
        body.type ?? "activity",
        (body.title ?? "SPARTA Update").slice(0, 120),
        (body.body ?? "").slice(0, 280),
        body.href ?? null,
        nowIso
      ),
    ]);

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Notification failed" },
      { status: 400 }
    );
  }
}
