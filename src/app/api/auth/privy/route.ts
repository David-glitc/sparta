import { NextResponse } from "next/server";
import { pickFields } from "@/lib/json-guards";
import { asRecord, optionalString } from "@/lib/json-guards";

/**
 * POST /api/auth/privy
 * Verifies a Privy authenticated user DID against Privy's server API using
 * NEXT_PUBLIC_PRIVY_APP_ID + PRIVY_APP_SECRET (stored as Cloudflare Worker secret).
 */
export async function POST(request: Request) {
  try {
    const body = pickFields(await request.json(), { privyId: "string" });
    const privyId = (body.privyId || "").trim();
    if (!privyId) {
      return NextResponse.json({ ok: false, error: "privyId required" }, { status: 400 });
    }

    const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmx7t625m00mf0glecnsk4dq2";
    const appSecret = process.env.PRIVY_APP_SECRET;
    if (!appSecret) {
      return NextResponse.json(
        { ok: false, error: "PRIVY_APP_SECRET not configured" },
        { status: 503 }
      );
    }

    const auth = Buffer.from(`${appId}:${appSecret}`).toString("base64");
    const res = await fetch(`https://auth.privy.io/api/v1/users/${encodeURIComponent(privyId)}`, {
      headers: {
        Authorization: `Basic ${auth}`,
        "privy-app-id": appId,
      },
    });

    if (!res.ok) {
      return NextResponse.json({ ok: false, verified: false }, { status: 401 });
    }

    const user = asRecord(await res.json());
    const verifiedId = optionalString(user.id);
    // Privy answered 200 but not with a user: don't call that verified.
    if (verifiedId === undefined) {
      return NextResponse.json({ ok: false, verified: false }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      verified: true,
      privyId: verifiedId,
      linkedAccountsCount: Array.isArray(user.linked_accounts) ? user.linked_accounts.length : 0,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 500 });
  }
}
