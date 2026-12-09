export type VenueId = "pm-amm" | "world" | "polymarket" | "kalshi";
export type VenueStatus = "live" | "coming_soon";
export type ChainId = "solana" | "polygon" | "base" | "regulated";

export type SportKey =
  | "all"
  | "football"
  | "basketball"
  | "tennis"
  | "motorsport"
  | "esports";

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  score: number | null;
  logo?: string;
}

export interface ScoreEvent {
  id: string;
  minute: string;
  type: "goal" | "yellow_card" | "red_card" | "sub" | "kickoff" | "halftime" | "fulltime" | "point";
  team: "home" | "away" | "neutral";
  headline: string;
  detail?: string;
  impactBps?: number;
}

export interface MatchStats {
  homePossession?: number;
  awayPossession?: number;
  homeShots?: number;
  awayShots?: number;
  homeShotsOnTarget?: number;
  awayShotsOnTarget?: number;
  homeXg?: number;
  awayXg?: number;
}

export interface Match {
  id: string;
  providerId: string;
  sport: Exclude<SportKey, "all">;
  league: string;
  leagueSlug: string;
  status: "live" | "upcoming" | "final";
  clock: string;
  kickoffAt: string;
  venueName?: string;
  home: TeamInfo;
  away: TeamInfo;
  events: ScoreEvent[];
  stats?: MatchStats;
  source: "espn-live" | "seeded";
}

export interface OrderBookLevel {
  price: number; // 0.01 - 0.99
  size: number;  // USD notional
}

export interface OrderBook {
  bids: OrderBookLevel[];
  asks: OrderBookLevel[];
  spreadBps: number;
  depthAt2Pct: number;
  lastTrade: number;
  source?: "polymarket-clob" | "d1-orders" | "unavailable";
  tokenId?: string;
}

export interface PmAmmPoolInfo {
  programId: string;
  marketId?: number;
  marketPda?: string;
  poolPda?: string;
  vaultPda?: string;
  isDynamic: boolean;
  liquidityL: number;
  initialL: number;
  yesReserve: number;
  noReserve: number;
  collateralReserve: number;
  feeBps: number;
  phase: "trading" | "commit_vault" | "resolved";
  vaultYesCommit?: number;
  vaultNoCommit?: number;
  vaultCommitEndsAt?: string;
  vaultMinTotal?: number;
  onChain?: boolean;
}

export interface WorldMarketInfo {
  programId: string; // prediCtPZCttYMvm2W3PtxmMxLmT1dtN7riU6Cxh6tM
  marketLedger?: string;
  yesMint?: string;
  noMint?: string;
  collateralSymbol: string; // CASH
  oracle: string; // Chainlink Data Streams + CRE
  permissionlessSplitMerge: boolean;
}

export interface Market {
  id: string;
  matchId?: string;
  venue: VenueId;
  chain: ChainId;
  sport: Exclude<SportKey, "all">;
  league: string;
  question: string;
  resolutionRule: string;
  resolutionSource: string;
  yesPrice: number; // 0.01 - 0.99
  noPrice: number;
  priceChange24h: number; // e.g. +0.06
  volume24h: number;
  totalVolume: number;
  liquidity: number;
  openInterest: number;
  closeAt: string;
  createdAt: string;
  status: "open" | "commit_vault" | "resolved" | "void";
  sparkline: number[];
  creatorHandle: string;
  creatorTier: "Open" | "Verified" | "Partner" | "Venue";
  creatorFeeBps: number; // 10 bps for Forge creator markets
  takerFeeBps: number;   // 50 bps total
  pmAmm?: PmAmmPoolInfo;
  world?: WorldMarketInfo;
  clobTokenId?: string;
  noClobTokenId?: string;
  polymarketSlug?: string;
  rankScore?: number;
  /** Why this market was recommended to this visitor, e.g. "Because you follow football". */
  reason?: string;
  rankBreakdown?: {
    freshness: number;
    liquidity: number;
    followAffinity: number;
    priceMovement: number;
    creatorScore: number;
    timeFit: number;
    penalties: number;
  };
}

export interface OrderRequest {
  idempotencyKey: string;
  marketId: string;
  side: "buy" | "sell";
  outcome: "yes" | "no";
  type: "market" | "limit";
  amountUsd: number;
  limitPrice?: number;
  maxSlippageBps: number;
  walletAddress?: string;
  txSignature?: string;
  mode: "solana-devnet" | "simulation";
  traderHandle?: string;
}

export interface OrderReceipt {
  orderId: string;
  idempotencyKey: string;
  marketId: string;
  venue: VenueId;
  side: "buy" | "sell";
  outcome: "yes" | "no";
  status: "filled" | "resting" | "rejected";
  shares: number;
  averagePrice: number;
  notionalUsd: number;
  fees: {
    takerBps: number;
    totalUsd: number;
    creatorBps: number;
    creatorUsd: number;
    platformUsd: number;
  };
  creatorHandle: string;
  mode: "solana-devnet" | "simulation";
  txSignature?: string;
  createdAt: string;
  washFiltered?: boolean;
}

export interface Position {
  id: string;
  marketId: string;
  marketQuestion: string;
  venue: VenueId;
  outcome: "yes" | "no";
  shares: number;
  avgEntryPrice: number;
  currentPrice: number;
  costBasisUsd: number;
  marketValueUsd: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  openedAt: string;
  mode: "solana-devnet" | "simulation";
  txSignature?: string;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  account: string;
  debit: number;
  credit: number;
  refType: "order_fill" | "creator_accrual" | "platform_fee" | "vault_commit";
  refId: string;
  memo: string;
}

export interface CreatorAccrual {
  id: string;
  creatorHandle: string;
  marketId: string;
  marketQuestion: string;
  takerVolumeUsd: number;
  accruedUsd: number;
  state: "vesting" | "payable" | "paid";
  vestAt: string;
  washRejectedUsd: number;
}

export interface SocialPost {
  id: string;
  authorHandle: string;
  authorName: string;
  authorTier: "Open" | "Verified" | "Partner";
  brierScore: number;
  body: string;
  taggedMarketIds: string[];
  positionBadge?: {
    marketId: string;
    outcome: "yes" | "no";
    entryPrice: number;
  };
  likes: number;
  replies: number;
  createdAt: string;
  /** Optional Solana Devnet transaction signature for on-chain verified trade activity posts. */
  txSignature?: string;
  /** Present when this feed item surfaces a live user trade from sparta_orders. */
  tradeCard?: {
    side: "buy" | "sell";
    outcome: "yes" | "no";
    shares: number;
    amountUsd: number;
    avgPrice: number;
    walletAddress?: string;
    txSignature?: string;
  };
  /** Why this post was recommended to this visitor. Absent for people they follow. */
  reason?: string;
  /** Present when this feed item is a live ESPN breaking sports news card. */
  newsCard?: {
    sport: string;
    headline: string;
    description: string;
    url: string;
    imageUrl?: string;
    source: string;
    suggestedQuestion?: string;
    suggestedLeague?: string;
    suggestedSport?: Exclude<SportKey, "all">;
    suggestedOracleAdapter?: string;
    matchedEntityNames?: string[];
  };
}

export interface AlertItem {
  id: string;
  type: "goal" | "fill" | "price_move" | "forge_live" | "vault_launch";
  title: string;
  body: string;
  marketId?: string;
  matchId?: string;
  priority: "high" | "normal";
  createdAt: string;
  read: boolean;
}

export interface VenueCapabilities {
  id: VenueId;
  name: string;
  shortName: string;
  chain: ChainId;
  network: string;
  status: VenueStatus;
  tagline: string;
  mechanism: string;
  settlement: string;
  programId?: string;
  instantCreate: boolean;
  fees: "venue" | "partner" | "pm-amm";
  creatorFeeBps: number;
  docsUrl: string;
}

export interface VenueAdapter {
  capabilities: VenueCapabilities;
  getOrderBook(market: Market): OrderBook;
  quoteOrder(market: Market, outcome: "yes" | "no", amountUsd: number): {
    expectedPrice: number;
    sharesOut: number;
    priceImpactBps: number;
    feeUsd: number;
    creatorFeeUsd: number;
    worstCasePrice: number;
  };
}
