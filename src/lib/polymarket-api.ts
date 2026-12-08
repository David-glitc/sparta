// Shapes of Polymarket's public Gamma and CLOB responses, and readers that check them. Polymarket
// sends some amounts as numbers and some as numeric strings, and JSON lists (outcomes, prices, token
// ids) as strings holding JSON; the types keep that as it arrives.
import { arrayOf, isRecord, numberOrNumericString, pickFields } from "@/lib/json-guards";

export interface GammaMarket {
  id: string;
  question?: string;
  slug?: string;
  conditionId?: string;
  outcomes?: string;
  outcomePrices?: string;
  clobTokenIds?: string;
  volume24hr?: number | string;
  volumeNum?: number | string;
  volume?: number | string;
  liquidityNum?: number | string;
  liquidity?: number | string;
  endDate?: string;
  description?: string;
  active?: boolean;
  closed?: boolean;
  acceptingOrders?: boolean;
}

export interface GammaEvent {
  id: string;
  title?: string;
  slug?: string;
  volume24hr?: number | string;
  liquidity?: number | string;
  endDate?: string;
  markets: GammaMarket[];
}

export interface ClobBookLevel {
  price: string;
  size: string;
}

export interface ClobBook {
  bids: ClobBookLevel[];
  asks: ClobBookLevel[];
  last_trade_price?: string;
}

const MARKET_TEXT = {
  question: "string",
  slug: "string",
  conditionId: "string",
  outcomes: "string",
  outcomePrices: "string",
  clobTokenIds: "string",
  endDate: "string",
  description: "string",
  active: "boolean",
  closed: "boolean",
  acceptingOrders: "boolean",
} as const;

const MARKET_AMOUNTS = ["volume24hr", "volumeNum", "volume", "liquidityNum", "liquidity"] as const;

function amounts<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, number | string>> {
  const out: Partial<Record<K, number | string>> = {};
  if (!isRecord(value)) return out;
  for (const key of keys) {
    const amount = numberOrNumericString(value[key]);
    if (amount !== undefined) out[key] = amount;
  }
  return out;
}

/** A Gamma market; one without a string id is dropped. */
export function readGammaMarket(value: unknown): GammaMarket | undefined {
  if (!isRecord(value) || typeof value.id !== "string") return undefined;
  return { id: value.id, ...pickFields(value, MARKET_TEXT), ...amounts(value, MARKET_AMOUNTS) };
}

/** A Gamma event with the markets in it that read cleanly; one without a string id is dropped. */
export function readGammaEvent(value: unknown): GammaEvent | undefined {
  if (!isRecord(value) || typeof value.id !== "string") return undefined;
  return {
    id: value.id,
    ...pickFields(value, { title: "string", slug: "string", endDate: "string" }),
    ...amounts(value, ["volume24hr", "liquidity"] as const),
    markets: arrayOf(value.markets, readGammaMarket),
  };
}

function readBookLevel(value: unknown): ClobBookLevel | undefined {
  const level = pickFields(value, { price: "string", size: "string" });
  return level.price !== undefined && level.size !== undefined ? { price: level.price, size: level.size } : undefined;
}

/** A CLOB order book; levels that aren't price/size strings are dropped. Not an object → undefined. */
export function readClobBook(value: unknown): ClobBook | undefined {
  if (!isRecord(value)) return undefined;
  return {
    bids: arrayOf(value.bids, readBookLevel),
    asks: arrayOf(value.asks, readBookLevel),
    ...pickFields(value, { last_trade_price: "string" }),
  };
}

/**
 * A Gamma list field (outcomes, outcomePrices, clobTokenIds), which holds JSON in a string. Items may
 * be strings or numbers; both come back as strings. Bad JSON or a non-list gives [].
 */
export function parseGammaList(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string | number => typeof v === "string" || typeof v === "number").map(String)
      : [];
  } catch {
    return [];
  }
}
