// Response shapes of our own API routes, shared by each route and the components that call it.
// Clients read them through ownApiBody / ownArrayField (src/lib/json-guards.ts), which treat every
// field as possibly missing, so an error body or an older deployment can't crash the page.
import type { LiveWalletSnapshot } from "@/lib/solana-rpc";
import { isRecord } from "@/lib/json-guards";
import type { PriceHistoryRange, PricePoint } from "@/lib/polymarket-live";
import type { Market, OrderBook, OrderReceipt, SportKey } from "@/lib/types";

/** GET /api/solana?address= */
export interface WalletResponse {
  ok: boolean;
  wallet: LiveWalletSnapshot;
  error: string;
}

/** GET and POST /api/devnet/faucet */
export interface FaucetResponse {
  ok: boolean;
  claimed: boolean;
  betaUsdcBalance: number;
  solDripped: number;
  devnetTxSig: string | null;
  note: string;
  error: string;
}

/** One order in GET /api/orders. */
export interface OrderListItem {
  id: string;
  marketId: string;
  marketQuestion: string;
  sport: Exclude<SportKey, "all">;
  outcome: string;
  side: "buy" | "sell";
  orderType: "market" | "limit";
  limitPrice?: number;
  amountUsd: number;
  shares: number;
  avgPrice: number;
  currentPrice: number;
  creatorHandle: string;
  creatorFeeUsd: number;
  walletAddress?: string;
  mode: string;
  txSignature?: string;
  createdAt: string;
}

/** GET /api/orders */
export interface OrdersResponse {
  ok: boolean;
  count: number;
  orders: OrderListItem[];
}

/** POST /api/orders */
export type OrderFillResponse = OrderReceipt & {
  onChainVerified: boolean;
  copiesFilled: number;
  error: string;
};

/** POST /api/pmamm/launch */
export interface LaunchResponse {
  market: Market;
  error: string;
}

/** GET /api/profile?handle= — profile is null when the handle has no saved profile. */
export interface ProfileResponse {
  profile: {
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string;
    favoriteClubs: string[];
    favoritePlayers: string[];
    favoriteSports: string[];
    referralCode: string;
    updatedAt: string;
  } | null;
}

/** GET and POST /api/streaks */
export interface StreakResponse {
  ok: boolean;
  currentStreak: number;
  longestStreak: number;
  points: number;
  tradesCount: number;
  marketsLaunched: number;
  tier: string;
  error: string;
}

/** GET /api/markets/[id]: recorded prices (oldest first) and the live order book. */
export interface MarketLiveResponse {
  range: PriceHistoryRange;
  history: PricePoint[];
  book: OrderBook;
}

/** Whether a body is a /api/markets/[id] response: it has a history list and an order book. */
export function isMarketLiveResponse(body: unknown): body is MarketLiveResponse {
  return isRecord(body) && Array.isArray(body.history) && isRecord(body.book);
}
