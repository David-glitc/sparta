import { type NextRequest, NextResponse } from "next/server";
import { getSpartaState } from "@/lib/store";
import { persistTipToD1 } from "@/lib/d1";
import { asRecord, optionalString } from "@/lib/json-guards";

export async function POST(req: NextRequest) {
  try {
    const body = asRecord(await req.json());
    const toHandle = (optionalString(body.toHandle) ?? "").trim().replace(/^@/, "");
    const amount = body.amount === undefined ? 5 : Number(body.amount);
    const token = body.token === "SOL" ? "SOL" : "USDC";

    if (!toHandle) {
      return NextResponse.json({ error: "Say who the tip is for." }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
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
