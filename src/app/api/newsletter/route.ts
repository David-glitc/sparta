import { NextResponse } from "next/server";

const subscribers = new Set<string>();

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; source?: string };
    const email = String(body.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    subscribers.add(email);
    return NextResponse.json({
      ok: true,
      email,
      message: "Subscribed to the SPARTA Match-Day Edge Brief.",
      count: subscribers.size,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
