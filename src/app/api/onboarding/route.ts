import { NextResponse } from "next/server";

const onboardingProfiles: Array<Record<string, unknown>> = [];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    onboardingProfiles.unshift({
      ...body,
      receivedAt: new Date().toISOString(),
    });
    if (onboardingProfiles.length > 200) onboardingProfiles.pop();
    return NextResponse.json({ ok: true, saved: true });
  } catch {
    return NextResponse.json({ error: "Invalid onboarding payload" }, { status: 400 });
  }
}
