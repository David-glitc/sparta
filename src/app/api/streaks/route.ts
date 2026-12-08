import { type NextRequest, NextResponse } from "next/server";
import { getDb, stmt } from "@/server/db";
import { pickFields } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

const EVENT_POINTS: Record<string, number> = {
  checkin: 25,
  trade: 50,
  launch_market: 150,
  follow: 15,
  comment: 20,
  faucet: 50,
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayUtc(): string {
  return new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
  if (!wallet) {
    return NextResponse.json({
      ok: true,
      currentStreak: 0,
      longestStreak: 0,
      points: 0,
      tradesCount: 0,
      marketsLaunched: 0,
      tier: "Initiate",
    });
  }

  const db = getDb();
  if (!db) {
    return NextResponse.json({
      ok: true,
      currentStreak: 1,
      longestStreak: 1,
      points: 50,
      tradesCount: 0,
      marketsLaunched: 0,
      tier: "Initiate",
    });
  }

  try {
    const rows = await db.all<{
      current_streak: number;
      longest_streak: number;
      points: number;
      trades_count: number;
      markets_launched: number;
      last_active_date: string;
    }>(
      stmt(
        `SELECT current_streak, longest_streak, points, trades_count, markets_launched, last_active_date
         FROM sparta_streaks
         WHERE wallet_address = ?`,
        wallet
      )
    );
    const row = rows.at(0);
    if (!row) {
      return NextResponse.json({
        ok: true,
        currentStreak: 0,
        longestStreak: 0,
        points: 0,
        tradesCount: 0,
        marketsLaunched: 0,
        tier: "Initiate",
      });
    }
    const pts = row.points || 0;
    const tier =
      pts >= 2500 ? "Spartan Legend" : pts >= 1000 ? "Phalanx Captain" : pts >= 300 ? "Hoplite" : "Initiate";
    return NextResponse.json({
      ok: true,
      currentStreak: row.current_streak || 1,
      longestStreak: row.longest_streak || 1,
      points: pts,
      tradesCount: row.trades_count || 0,
      marketsLaunched: row.markets_launched || 0,
      lastActiveDate: row.last_active_date,
      tier,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      currentStreak: 0,
      longestStreak: 0,
      points: 0,
      tradesCount: 0,
      marketsLaunched: 0,
      tier: "Initiate",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = pickFields(await req.json(), {
      walletAddress: "string",
      handle: "string",
      eventType: "string",
    });
    const wallet = (body.walletAddress ?? "").trim();
    if (!wallet) {
      return NextResponse.json({ error: "walletAddress is required" }, { status: 400 });
    }
    const eventType = (body.eventType ?? "checkin").trim().toLowerCase();
    const earned = EVENT_POINTS[eventType] ?? 20;
    const today = todayUtc();
    const yesterday = yesterdayUtc();
    const nowIso = new Date().toISOString();

    const db = getDb();
    if (!db) {
      return NextResponse.json({ ok: true, earned, currentStreak: 1, points: earned });
    }

    const rows = await db.all<{
      current_streak: number;
      longest_streak: number;
      points: number;
      trades_count: number;
      markets_launched: number;
      last_active_date: string;
    }>(
      stmt(
        `SELECT current_streak, longest_streak, points, trades_count, markets_launched, last_active_date
         FROM sparta_streaks
         WHERE wallet_address = ?`,
        wallet
      )
    );
    const existing = rows.at(0);
    let currentStreak = 1;
    let longestStreak = 1;
    let points = earned;
    let tradesCount = eventType === "trade" ? 1 : 0;
    let marketsLaunched = eventType === "launch_market" ? 1 : 0;

    if (existing) {
      if (existing.last_active_date === today) {
        currentStreak = existing.current_streak;
      } else if (existing.last_active_date === yesterday) {
        currentStreak = existing.current_streak + 1;
      } else {
        currentStreak = 1;
      }
      longestStreak = Math.max(existing.longest_streak, currentStreak);
      points = existing.points + earned;
      tradesCount = existing.trades_count + (eventType === "trade" ? 1 : 0);
      marketsLaunched = existing.markets_launched + (eventType === "launch_market" ? 1 : 0);
    }

    await db.batch([
      stmt(
        `INSERT INTO sparta_streaks
           (wallet_address, handle, current_streak, longest_streak, points, trades_count, markets_launched, last_active_date, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(wallet_address) DO UPDATE SET
           handle = COALESCE(excluded.handle, sparta_streaks.handle),
           current_streak = excluded.current_streak,
           longest_streak = excluded.longest_streak,
           points = excluded.points,
           trades_count = excluded.trades_count,
           markets_launched = excluded.markets_launched,
           last_active_date = excluded.last_active_date,
           updated_at = excluded.updated_at`,
        wallet,
        (body.handle ?? "").trim().replace(/^@/, "") || null,
        currentStreak,
        longestStreak,
        points,
        tradesCount,
        marketsLaunched,
        today,
        nowIso
      ),
    ]);

    return NextResponse.json({
      ok: true,
      earned,
      currentStreak,
      longestStreak,
      points,
      tradesCount,
      marketsLaunched,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Streak update failed" },
      { status: 400 }
    );
  }
}
