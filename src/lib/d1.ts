/**
 * Cloudflare D1 REST Client (managed via cf.creds -> .env.local)
 * Executes parameterized SQL queries against SPARTA's live Cloudflare D1 database
 * with zero-crash fallback if running offline.
 */

const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CF_D1_DB_ID = process.env.CLOUDFLARE_D1_DATABASE_ID;

export function isD1Configured(): boolean {
  return Boolean(CF_ACCOUNT_ID && CF_API_TOKEN && CF_D1_DB_ID);
}

export async function queryD1<T = Record<string, unknown>>(
  sql: string,
  params: Array<string | number | null> = []
): Promise<T[] | null> {
  if (!isD1Configured()) return null;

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
