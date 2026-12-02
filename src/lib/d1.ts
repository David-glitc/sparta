import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * SPARTA Cloudflare D1 Client
 * 1. Uses native zero-latency Cloudflare Worker binding `env.SPARTA_DB` in production.
 * 2. Falls back to Cloudflare D1 REST API when running locally with env credentials.
 * 3. Graceful no-crash fallback if offline.
 */

interface D1PreparedStatement {
  bind: (...values: Array<string | number | null>) => D1PreparedStatement;
  all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>;
}

interface D1DatabaseBinding {
  prepare: (query: string) => D1PreparedStatement;
}

const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CF_D1_DB_ID = process.env.CLOUDFLARE_D1_DATABASE_ID;

function getNativeD1Binding(): D1DatabaseBinding | null {
  try {
    const ctx = getCloudflareContext();
    const env = ctx?.env as Record<string, unknown> | undefined;
    const db = env?.SPARTA_DB as D1DatabaseBinding | undefined;
    return db && typeof db.prepare === "function" ? db : null;
  } catch {
    return null;
  }
}

export function isD1Configured(): boolean {
  return Boolean(getNativeD1Binding() || (CF_ACCOUNT_ID && CF_API_TOKEN && CF_D1_DB_ID));
}

export async function queryD1<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = []
): Promise<T[] | null> {
  // 1. Native Cloudflare Worker D1 binding (~1-3ms, zero external HTTP)
  const binding = getNativeD1Binding();
  if (binding) {
    try {
      const stmt = params.length > 0 ? binding.prepare(sql).bind(...params) : binding.prepare(sql);
      const res = await stmt.all<T>();
      return res.results ?? [];
    } catch {
      return null;
    }
  }

  // 2. REST API fallback for local Node dev
  if (!CF_ACCOUNT_ID || !CF_API_TOKEN || !CF_D1_DB_ID) return null;
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DB_ID}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${CF_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sql, params }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      success?: boolean;
      result?: Array<{ results?: T[] }>;
    };
    if (!json.success) return null;
    return json.result?.[0]?.results ?? [];
  } catch {
    return null;
  }
}

export async function persistOrderToD1(order: {
  id: string;
  idempotencyKey: string;
  marketId: string;
  outcome: string;
  amountUsd: number;
  shares: number;
  avgPrice: number;
  creatorHandle: string;
  creatorFeeUsd: number;
  createdAt: string;
}) {
  await queryD1(
    `INSERT OR IGNORE INTO sparta_orders
      (id, idempotency_key, market_id, outcome, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.id,
      order.idempotencyKey,
      order.marketId,
      order.outcome,
      order.amountUsd,
      order.shares,
      order.avgPrice,
      order.creatorHandle,
      order.creatorFeeUsd,
      order.createdAt,
    ]
  );
}

export async function persistPostToD1(post: {
  id: string;
  authorHandle: string;
  authorName: string;
  body: string;
  taggedMarketIds: string[];
  createdAt: string;
}) {
  await queryD1(
    `INSERT OR IGNORE INTO sparta_posts
      (id, author_handle, author_name, body, tagged_markets, likes, reposts, created_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?)`,
    [
      post.id,
      post.authorHandle,
      post.authorName,
      post.body,
      JSON.stringify(post.taggedMarketIds),
      post.createdAt,
    ]
  );
}

export async function persistTipToD1(tip: {
  id: string;
  toHandle: string;
  amount: number;
  token: string;
  createdAt: string;
}) {
  await queryD1(
    `INSERT OR IGNORE INTO sparta_tips (id, to_handle, amount, token, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [tip.id, tip.toHandle, tip.amount, tip.token, tip.createdAt]
  );
}

export async function persistNewsletterToD1(email: string, source = "landing"): Promise<boolean> {
  const res = await queryD1(
    `INSERT OR IGNORE INTO sparta_newsletter (email, source, created_at) VALUES (?, ?, ?)`,
    [email, source, new Date().toISOString()]
  );
  return res !== null;
}

export async function persistOnboardingToD1(profile: {
  handle: string;
  avatarId: string;
  favoriteSports: string[];
  experience: string;
  platforms: string[];
}): Promise<boolean> {
  const res = await queryD1(
    `INSERT INTO sparta_onboarding (id, handle, avatar_id, favorite_sports, experience, platforms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      `onb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      profile.handle,
      profile.avatarId,
      JSON.stringify(profile.favoriteSports),
      profile.experience,
      JSON.stringify(profile.platforms),
      new Date().toISOString(),
    ]
  );
  return res !== null;
}

export interface D1CommentRow {
  id: string;
  post_id: string;
  author_name: string;
  author_handle: string;
  body: string;
  created_at: string;
}

export async function persistCommentToD1(comment: {
  id: string;
  postId: string;
  authorName: string;
  authorHandle: string;
  body: string;
  createdAt: string;
}): Promise<boolean> {
  const res = await queryD1(
    `INSERT OR IGNORE INTO sparta_comments (id, post_id, author_name, author_handle, body, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      comment.id,
      comment.postId,
      comment.authorName,
      comment.authorHandle,
      comment.body,
      comment.createdAt,
    ]
  );
  return res !== null;
}

export async function fetchCommentsFromD1(postId: string): Promise<D1CommentRow[]> {
  const rows = await queryD1<D1CommentRow>(
    `SELECT id, post_id, author_name, author_handle, body, created_at
     FROM sparta_comments WHERE post_id = ? ORDER BY created_at DESC LIMIT 50`,
    [postId]
  );
  return rows ?? [];
}
