import { NextResponse } from "next/server";
import { persistNewsletterToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { pickFields } from "@/lib/json-guards";

const subscribers = new Set<string>();

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "newsletter", 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many requests — try again shortly." }, { status: 429 });
  }

  try {
    const body = pickFields(await req.json(), { email: "string", source: "string" });
    const email = (body.email ?? "").trim().toLowerCase();
    const source = (body.source || "landing").slice(0, 40);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    subscribers.add(email);
    const savedToD1 = await persistNewsletterToD1(email, source);
    return NextResponse.json({
      ok: true,
      email,
      savedToD1,
      message: "Subscribed to the SPARTA Match-Day Edge Brief.",
      count: subscribers.size,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
