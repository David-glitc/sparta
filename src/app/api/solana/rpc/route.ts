import { type NextRequest, NextResponse } from "next/server";
import { getDevnetRpcEndpoints } from "@/lib/solana-rpc";
import { field, optionalString } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

const ALLOWED_METHODS = new Set([
  "getLatestBlockhash",
  "getRecentBlockhash",
  "getAccountInfo",
  "getMultipleAccounts",
  "getTokenAccountBalance",
  "getTokenAccountsByOwner",
  "getBalance",
  "getSlot",
  "getSignatureStatuses",
  "getTransaction",
  "simulateTransaction",
  "sendTransaction",
  "getFeeForMessage",
  "getMinimumBalanceForRentExemption",
]);

/**
 * Proxies safe Solana Devnet JSON-RPC calls from the browser through our server-side
 * Alchemy Devnet RPC rotation so users never hit public api.devnet.solana.com 429s or CORS errors.
 */
export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json();
    const method = optionalString(field(body, "method"));
    const rawId = field(body, "id");
    const id = typeof rawId === "string" || typeof rawId === "number" ? rawId : null;

    if (method === undefined || !ALLOWED_METHODS.has(method)) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: "RPC method not allowed on Devnet proxy" },
        },
        { status: 400 }
      );
    }

    const payload = JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? 1,
      method,
      params: field(body, "params") ?? [],
    });

    const endpoints = getDevnetRpcEndpoints();
    let lastError = "All Devnet RPC endpoints failed";

    for (const url of endpoints) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) {
          lastError = `Upstream HTTP ${res.status}`;
          continue;
        }
        const text = await res.text();
        return new NextResponse(text, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });
      } catch (e) {
        lastError = e instanceof Error ? e.message : "Upstream timeout";
      }
    }

    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: lastError },
      },
      { status: 502 }
    );
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON-RPC payload" } },
      { status: 400 }
    );
  }
}
