import { NextResponse } from "next/server";
import { persistOnboardingToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "onboarding", 15, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = (await req.json()) as {
      handle?: string;
      avatarId?: string;
      favoriteSports?: string[];
      experience?: string;
      platforms?: string[];
    };
    const savedToD1 = await persistOnboardingToD1({
      handle: String(body.handle || "spartan").replace(/^@/, "").slice(0, 28),
      avatarId: String(body.avatarId || "spartan-blue").slice(0, 32),
      favoriteSports: Array.isArray(body.favoriteSports) ? body.favoriteSports.slice(0, 8) : [],
      experience: String(body.experience || "weekend").slice(0, 32),
      platforms: Array.isArray(body.platforms) ? body.platforms.slice(0, 10) : [],
    });
    return NextResponse.json({ ok: true, savedToD1 });
  } catch {
    return NextResponse.json({ error: "Invalid onboarding payload" }, { status: 400 });
  }
}
