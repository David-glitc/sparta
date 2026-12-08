import { type NextRequest, NextResponse } from "next/server";
import { getSpartaState } from "@/lib/store";
import { persistTipToD1 } from "@/lib/d1";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const toHandle = String(body.toHandle || "touchline").replace(/^@/, "");
    const amount = Number(body.amount || 5);
    const token = body.token === "SOL" ? "SOL" : "USDC";

    if (amount <= 0) {
      return NextResponse.json({ error: "Tip amount must be positive." }, { status: 400 });
    }

    const state = getSpartaState();
    const nowIso = new Date().toISOString();

    const tipId = `tip_${Date.now().toString(36)}`;
    void persistTipToD1({ id: tipId, toHandle, amount, token, createdAt: nowIso });

    state.alerts.unshift({
      id: tipId,
      type: "fill",
      title: `Tip sent to @${toHandle}`,
      body: `You tipped ${amount} ${token} to @${toHandle} from the feed.`,
      priority: "normal",
      createdAt: nowIso,
      read: false,
    });

    return NextResponse.json(
      {
        ok: true,
        toHandle,
        amount,
        token,
        createdAt: nowIso,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Tip failed." }, { status: 400 });
  }
}
