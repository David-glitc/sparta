export type FollowStatus = "active" | "paused" | "stopped";
export type FillStatus = "filled" | "skipped";
export type Outcome = "yes" | "no";

export interface TraderOrder {
  orderId: string;
  traderHandle: string;
  marketId: string;
  marketQuestion: string;
  side: "buy" | "sell";
  outcome: Outcome;
  amountUsd: number;
  price: number;
  createdAt: string;
}

export interface CopyFollow {
  id: string;
  followerHandle: string;
  leaderHandle: string;
  perTradeUsd: number;
  budgetUsd: number;
  maxPrice: number;
  status: FollowStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CopyFollowView extends CopyFollow {
  spentUsd: number;
  fills: number;
}

export interface CopyFill {
  id: string;
  followId: string;
  leaderOrderId: string;
  followerHandle: string;
  leaderHandle: string;
  marketId: string;
  marketQuestion: string;
  outcome: Outcome;
  status: FillStatus;
  amountUsd: number;
  shares: number;
  price: number;
  reason: string | null;
  createdAt: string;
}

export interface FollowSpec {
  followerHandle: string;
  leaderHandle: string;
  perTradeUsd: number;
  budgetUsd: number;
  maxPrice: number;
}

export interface StatusSpec {
  followId: string;
  followerHandle: string;
  status: FollowStatus;
}

export interface LeaderFill {
  order: TraderOrder;
  marketPrice: number;
  takerFeeBps: number;
}

export interface CopyingSummary {
  follows: CopyFollowView[];
  recentFills: CopyFill[];
}

export interface LeaderProfile {
  handle: string;
  copiers: number;
  recentOrders: TraderOrder[];
}
