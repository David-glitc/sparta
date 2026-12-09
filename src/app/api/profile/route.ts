import { type NextRequest, NextResponse } from "next/server";
import { fetchProfileFromD1, upsertProfileInD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseStringArray, pickFields } from "@/lib/json-guards";
import { getDb, stmt } from "@/server/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const handle = (searchParams.get("handle") ?? "").replace(/^@/, "").toLowerCase();
  if (!handle) {
    return NextResponse.json({ error: "handle is required." }, { status: 400 });
  }
  const row = await fetchProfileFromD1(handle);
  if (!row) {
    return NextResponse.json({ profile: null });
  }
  return NextResponse.json({
    profile: {
      handle: row.handle,
      displayName: row.display_name,
      bio: row.bio,
      avatarUrl: row.avatar_url,
      favoriteClubs: parseStringArray(row.favorite_clubs),
      favoritePlayers: parseStringArray(row.favorite_players),
      favoriteSports: parseStringArray(row.favorite_sports),
      referralCode: row.referral_code,
      updatedAt: row.updated_at,
    },
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "profile", 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  try {
    const body = pickFields(await req.json(), {
      handle: "string",
      displayName: "string",
      bio: "string",
      avatarUrl: "string",
      favoriteClubs: "string[]",
      favoritePlayers: "string[]",
      favoriteSports: "string[]",
      referralCode: "string",
    });
    const handle = (body.handle ?? "").replace(/^@/, "").trim().toLowerCase().slice(0, 28);
    if (!handle) {
      return NextResponse.json({ error: "Handle is required" }, { status: 400 });
    }
    const avatarUrl = (body.avatarUrl || "/avatars/av-1.jpg").slice(0, 120_000);
    const savedToD1 = await upsertProfileInD1({
      handle,
      displayName: (body.displayName || handle).slice(0, 48),
      bio: (body.bio ?? "").slice(0, 220),
      avatarUrl,
      favoriteClubs: (body.favoriteClubs ?? []).slice(0, 6),
      favoritePlayers: (body.favoritePlayers ?? []).slice(0, 6),
      favoriteSports: (body.favoriteSports ?? []).slice(0, 5),
      referralCode: (body.referralCode || `SPARTA-${handle.toUpperCase().slice(0, 8)}`).slice(0, 24),
    });
    return NextResponse.json({ ok: true, savedToD1, handle });
  } catch {
    return NextResponse.json({ error: "Invalid profile payload" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const handle = req.nextUrl.searchParams.get("handle")?.trim().replace(/^@/, "").toLowerCase() ?? "";
    const wallet = req.nextUrl.searchParams.get("wallet")?.trim() ?? "";
    const db = getDb();
    if (db && (handle || wallet)) {
      const stmts = [];
      if (handle) stmts.push(stmt(`DELETE FROM sparta_profiles WHERE handle = ?`, handle));
      if (wallet) {
        stmts.push(stmt(`DELETE FROM sparta_streaks WHERE wallet_address = ?`, wallet));
        stmts.push(stmt(`DELETE FROM sparta_notifications WHERE wallet_address = ?`, wallet));
      }
      if (stmts.length > 0) await db.batch(stmts);
    }
    return NextResponse.json({ ok: true, deleted: true });
  } catch {
    return NextResponse.json({ error: "Could not delete account" }, { status: 500 });
  }
}
