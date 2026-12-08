import { NextResponse } from "next/server";
import { persistOnboardingToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { pickFields } from "@/lib/json-guards";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "onboarding", 15, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = pickFields(await req.json(), {
      handle: "string",
      avatarId: "string",
      favoriteSports: "string[]",
      experience: "string",
      platforms: "string[]",
    });
    const savedToD1 = await persistOnboardingToD1({
      handle: (body.handle || "spartan").replace(/^@/, "").slice(0, 28),
      avatarId: (body.avatarId || "spartan-blue").slice(0, 32),
      favoriteSports: (body.favoriteSports ?? []).slice(0, 8),
      experience: (body.experience || "weekend").slice(0, 32),
      platforms: (body.platforms ?? []).slice(0, 10),
    });
    return NextResponse.json({ ok: true, savedToD1 });
  } catch {
    return NextResponse.json({ error: "Invalid onboarding payload" }, { status: 400 });
  }
}
