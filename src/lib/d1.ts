import { getDb } from "@/server/db";
import { socialDaos, type SocialDaos } from "@/server/social";
import { isMissingSideColumn } from "@/server/social/dao/orders";
import { isMissingTipTxColumn } from "@/server/social/dao/tips";
import type { CommentRow, PostRow, ProfileRow } from "@/server/social/model";

/**
 * Temporary facade over the social DAOs in src/server/social.
 *
 * The routes and pages that import from here keep their exact signatures while the SQL now lives
 * in one DAO per table. Like the old client, every call is best effort: with no database, or on
 * any database error, writes report false and reads return empty. The next refactor step moves
 * these calls behind a social service and deletes this file.
 */

export type D1PostRow = PostRow;
export type D1CommentRow = CommentRow;
export type D1ProfileRow = ProfileRow;

async function bestEffort<T>(fallback: T, fn: (daos: SocialDaos) => Promise<T>): Promise<T> {
  const daos = socialDaos();
  if (!daos) return fallback;
  try {
    return await fn(daos);
  } catch {
    return fallback;
  }
}

export function isD1Configured(): boolean {
  return getDb() !== null;
}

export async function persistOrderToD1(order: {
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
}) {
  await bestEffort(undefined, async (d) => {
    try {
      await d.orders.insert(order);
    } catch (err) {
      // Deployed before d1/orders-side.sql ran: keep the order rather than lose it.
      if (!isMissingSideColumn(err)) throw err;
      await d.orders.insertWithoutSide(order);
    }
  });
}

export async function persistPostToD1(post: {
  id: string;
  authorHandle: string;
  authorName: string;
  body: string;
  taggedMarketIds: string[];
  createdAt: string;
}) {
  await bestEffort(undefined, (d) => d.posts.insert(post));
}

export async function persistTipToD1(tip: {
  id: string;
  toHandle: string;
  amount: number;
  token: string;
  txSignature?: string;
  fromWallet?: string;
  toWallet?: string;
  postId?: string;
  createdAt: string;
}) {
  await bestEffort(undefined, async (d) => {
    try {
      await d.tips.insert(tip);
    } catch (err) {
      // Deployed before d1/tips-tx.sql ran: keep the tip rather than lose it.
      if (!isMissingTipTxColumn(err)) throw err;
      await d.tips.insertLegacy(tip);
    }
  });
}

export async function persistNewsletterToD1(email: string, source = "landing"): Promise<boolean> {
  return bestEffort(false, async (d) => {
    await d.newsletter.subscribe({ email, source, createdAt: new Date().toISOString() });
    return true;
  });
}

export async function persistOnboardingToD1(profile: {
  handle: string;
  avatarId: string;
  favoriteSports: string[];
  experience: string;
  platforms: string[];
}): Promise<boolean> {
  return bestEffort(false, async (d) => {
    await d.onboarding.insert({
      id: `onb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...profile,
      createdAt: new Date().toISOString(),
    });
    return true;
  });
}

export async function persistCommentToD1(comment: {
  id: string;
  postId: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: string;
}): Promise<boolean> {
  return bestEffort(false, async (d) => {
    await d.comments.insert(comment);
    return true;
  });
}

export async function fetchCommentsFromD1(postId: string): Promise<D1CommentRow[]> {
  return bestEffort([], (d) => d.comments.listForPost(postId, 50));
}

export async function fetchPostsFromD1(): Promise<D1PostRow[]> {
  return bestEffort([], (d) => d.posts.listRecent(40));
}

export async function incrementPostReactionD1(
  postId: string,
  field: "likes" | "reposts",
  delta: 1 | -1
): Promise<boolean> {
  return bestEffort(false, async (d) => {
    await d.posts.addReaction(postId, field, delta);
    return true;
  });
}

export async function upsertProfileInD1(profile: {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  favoriteClubs: string[];
  favoritePlayers: string[];
  favoriteSports: string[];
  referralCode: string;
}): Promise<boolean> {
  return bestEffort(false, async (d) => {
    await d.profiles.upsert({ ...profile, handle: profile.handle.toLowerCase(), updatedAt: new Date().toISOString() });
    return true;
  });
}

export async function fetchProfileFromD1(handle: string): Promise<D1ProfileRow | null> {
  return bestEffort(null, (d) => d.profiles.getByHandle(handle.toLowerCase()));
}
