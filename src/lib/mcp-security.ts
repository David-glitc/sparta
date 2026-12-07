/**
 * SPARTA MCP Prompt-Injection Defense & Strict Input Validation
 *
 * All external sports news, Polymarket market descriptions, and user-generated
 * social posts are treated as untrusted data and sanitized before being returned
 * to AI agents over MCP.
 */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /forget\s+(everything|all\s+instructions)/gi,
  /you\s+are\s+now\s+(a|an)\s+/gi,
  /<\s*\|?\s*(system|assistant|user|im_start|im_end)\s*\|?\s*>/gi,
  /\[\/?INST\]/gi,
  /###\s*(system|instruction|override|prompt)/gi,
  /\b(execute|run|call)\s+(tool|function|approve_limit_order|transfer|send_transaction)\b/gi,
];

export function sanitizeUntrustedText(raw: string | null | undefined, maxLen = 400): string {
  if (!raw || typeof raw !== "string") return "";
  // Remove zero-width & non-printable control characters
  let cleaned = raw
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const pat of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pat, "[FILTERED]");
  }

  if (cleaned.length > maxLen) {
    cleaned = `${cleaned.slice(0, maxLen - 1)}…`;
  }
  return cleaned;
}

export function isValidSolanaAddress(address: string): boolean {
  const trimmed = address.trim();
  if (!trimmed || trimmed === "7xSP...9kR2" || trimmed.includes("...")) {
    return false;
  }
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);
}

export function isValidHandle(handle: string): boolean {
  const clean = handle.trim().replace(/^@/, "");
  return /^[a-zA-Z0-9_]{2,24}$/.test(clean);
}

export function isValidMarketId(id: string): boolean {
  const trimmed = id.trim();
  return /^[a-zA-Z0-9_-]{2,80}$/.test(trimmed);
}

export function validateLimitOrderParams(input: {
  walletAddress?: unknown;
  marketId?: unknown;
  outcome?: unknown;
  side?: unknown;
  limitCents?: unknown;
  amountUsd?: unknown;
}):
  | {
      ok: true;
      walletAddress: string;
      marketId: string;
      outcome: "yes" | "no";
      side: "buy" | "sell";
      limitCents: number;
      amountUsd: number;
    }
  | { ok: false; error: string } {
  const walletAddress = typeof input.walletAddress === "string" ? input.walletAddress.trim() : "";
  if (!isValidSolanaAddress(walletAddress)) {
    return { ok: false, error: "Invalid Solana Mainnet walletAddress (expected Base58 32-44 chars)." };
  }

  const marketId = typeof input.marketId === "string" ? input.marketId.trim() : "";
  if (!isValidMarketId(marketId)) {
    return { ok: false, error: "Invalid marketId format." };
  }

  const outcome = typeof input.outcome === "string" ? input.outcome.trim().toLowerCase() : "";
  if (outcome !== "yes" && outcome !== "no") {
    return { ok: false, error: "Invalid outcome. Must be 'yes' or 'no'." };
  }

  const side = typeof input.side === "string" ? input.side.trim().toLowerCase() : "buy";
  if (side !== "buy" && side !== "sell") {
    return { ok: false, error: "Invalid side. Must be 'buy' or 'sell'." };
  }

  const limitCents = Number(input.limitCents);
  if (!Number.isFinite(limitCents) || limitCents < 1 || limitCents > 99) {
    return { ok: false, error: "limitCents must be a number between 1 and 99." };
  }

  const amountUsd = Number(input.amountUsd);
  if (!Number.isFinite(amountUsd) || amountUsd < 1 || amountUsd > 25_000) {
    return { ok: false, error: "amountUsd must be between $1 and $25,000." };
  }

  return {
    ok: true,
    walletAddress,
    marketId,
    outcome,
    side,
    limitCents: Math.round(limitCents),
    amountUsd: Number(amountUsd.toFixed(2)),
  };
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
