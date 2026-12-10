// Rows and input specs for the social tables (sparta_posts, sparta_comments, sparta_tips,
// sparta_profiles, sparta_onboarding, sparta_newsletter, sparta_orders). Leaf module: imports nothing.

export interface PostRow {
  id: string;
  author_handle: string;
  author_name: string;
  body: string;
  tagged_markets: string;
  // Nullable in d1/schema.sql (DEFAULT only, no NOT NULL).
  likes: number | null;
  reposts: number | null;
  created_at: string;
}

export interface CommentRow {
  id: string;
  post_id: string;
  author_name: string;
  author_handle: string;
  body: string;
  created_at: string;
}

export interface ProfileRow {
  handle: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  favorite_clubs: string;
  favorite_players: string;
  favorite_sports: string;
  referral_code: string;
  updated_at: string;
}

export interface NewOrder {
  id: string;
  idempotencyKey: string;
  marketId: string;
  outcome: string;
  side?: "buy" | "sell";
  orderType?: "market" | "limit";
  limitPrice?: number;
  amountUsd: number;
  shares: number;
  avgPrice: number;
  creatorHandle: string;
  creatorFeeUsd: number;
  walletAddress?: string;
  mode?: string;
  txSignature?: string;
  createdAt: string;
}

export interface NewPost {
  id: string;
  authorHandle: string;
  authorName: string;
  body: string;
  taggedMarketIds: string[];
  createdAt: string;
}

export type ReactionField = "likes" | "reposts";

export interface NewComment {
  id: string;
  postId: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: string;
}

export interface NewTip {
  id: string;
  toHandle: string;
  amount: number;
  token: string;
  txSignature?: string;
  fromWallet?: string;
  toWallet?: string;
  postId?: string;
  createdAt: string;
}

export interface NewSubscriber {
  email: string;
  source: string;
  createdAt: string;
}

export interface NewOnboarding {
  id: string;
  handle: string;
  avatarId: string;
  favoriteSports: string[];
  experience: string;
  platforms: string[];
  createdAt: string;
}

export interface ProfileUpsert {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  favoriteClubs: string[];
  favoritePlayers: string[];
  favoriteSports: string[];
  referralCode: string;
  updatedAt: string;
}
