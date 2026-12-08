import { NextResponse } from "next/server";
import { pickFields } from "@/lib/json-guards";

/**
 * POST /api/mm/register
 * Self-serve registration for Market Makers to unlock 0% (0 bps) maker fees
 * across all SPARTA sports pools and order books.
 */
export async function POST(request: Request) {
  try {
    const body = pickFields(await request.json(), {
      firmName: "string",
      solanaPubkey: "string",
      contactEmail: "string",
      sports: "string[]",
    });

    const firmName = (body.firmName || "").trim();
    const solanaPubkey = (body.solanaPubkey || "").trim();
    const contactEmail = (body.contactEmail || "").trim();

    if (!firmName || !solanaPubkey || !contactEmail) {
      return NextResponse.json(
        {
          ok: false,
          error: "firmName, solanaPubkey, and contactEmail are required.",
        },
        { status: 400 }
      );
    }

    const suffix = Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const apiKey = `sparta_mm_${suffix}`;

    return NextResponse.json({
      ok: true,
      registeredAt: new Date().toISOString(),
      firmName,
      solanaPubkey,
      apiKey,
      feeTier: {
        status: "ACTIVE_ZERO_MAKER_FEE",
        makerFeeBps: 0,
        takerFeeBps: 100,
        dailyUsdcRebates: true,
      },
      endpoints: {
        markets: "GET /api/mm/markets",
        liveOddsConsensus: "GET /api/odds",
        placeOrder: "POST /api/orders",
      },
      usageHeader: `x-sparta-mm-key: ${apiKey}`,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }
}
