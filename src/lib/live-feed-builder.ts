import { fetchPostsFromD1 } from "@/lib/d1";
import { parseStringArray } from "@/lib/json-guards";
import {
  fetchLiveSportsNews,
  type LiveSportsNewsItem,
  type NewsNetwork,
} from "@/lib/live-news";
import {
  extractSportsEntities,
  findBestMatchingMarket,
  suggestMarketFromNews,
} from "@/lib/sports-entity-index";
import { getDb, stmt } from "@/server/db";
import type { Market, OrderReceipt, Position, SocialPost } from "@/lib/types";

const NEWS_SPORT_TO_MARKET_SPORT: Record<LiveSportsNewsItem["sport"], Market["sport"]> = {
  Football: "football",
  NBA: "basketball",
  "Formula 1": "motorsport",
  Tennis: "tennis",
  UFC: "esports",
};

const NEWS_SOURCE_HANDLE: Record<NewsNetwork, string> = {
  ESPN: "espn_wire",
  "BBC Sport": "bbc_sport",
  "Sky Sports": "sky_sports",
  "The Guardian": "guardian_sport",
  "CBS Sports": "cbs_sports",
};

export function mapD1PostsToSocial(d1Rows: Awaited<ReturnType<typeof fetchPostsFromD1>>): SocialPost[] {
  return d1Rows.map((r) => {
    const tagged = parseStringArray(r.tagged_markets);
    return {
      id: r.id,
      authorHandle: r.author_handle,
      authorName: r.author_name,
      authorTier: "Verified",
      brierScore: 0.16,
      body: r.body,
      taggedMarketIds: tagged,
      likes: r.likes ?? 0,
      replies: 0,
      createdAt: r.created_at,
    };
  });
}

export function mapLiveNewsToFeedPosts(news: LiveSportsNewsItem[], markets: Market[]): SocialPost[] {
  return news.map((item) => {
    const marketSport = NEWS_SPORT_TO_MARKET_SPORT[item.sport];
    const matchedEntities = extractSportsEntities(`${item.headline} ${item.description}`);
    const matchedEntityNames = matchedEntities
      .filter((e) => e.sport === marketSport && (e.kind === "club" || e.kind === "athlete"))
      .map((e) => e.name)
      .slice(0, 3);

    const bestMarket = findBestMatchingMarket(item.headline, item.description, marketSport, markets);
    const attachedIds = bestMarket ? [bestMarket.id] : [];
    const suggestion = suggestMarketFromNews(item.headline, marketSport, matchedEntities);

    const sourceName = item.source;

    return {
      id: `news-${item.id}`,
      authorHandle: NEWS_SOURCE_HANDLE[sourceName] || "espn_wire",
      authorName: sourceName,
      authorTier: "Partner",
      brierScore: 0.12,
      body: item.description ? `${item.headline}\n${item.description}` : item.headline,
      taggedMarketIds: attachedIds,
      likes: 0,
      replies: 0,
      createdAt: item.publishedAt,
      newsCard: {
        sport: item.sport,
        headline: item.headline,
        description: item.description,
        url: item.url,
        imageUrl: item.imageUrl,
        source: sourceName,
        suggestedQuestion: suggestion.question,
        suggestedLeague: suggestion.league,
        suggestedSport: marketSport,
        suggestedOracleAdapter: suggestion.oracleAdapter,
        matchedEntityNames,
      },
    };
  });
}

export async function fetchLiveOrdersAndPositionsFromD1(markets: Market[]): Promise<{
  orders: OrderReceipt[];
  positions: Position[];
}> {
  const db = getDb();
  if (!db) return { orders: [], positions: [] };

  try {
    const rows = await db.all<{
      id: string;
      idempotency_key: string;
      market_id: string;
      outcome: string;
      amount_usd: number;
      shares: number;
      avg_price: number;
      creator_handle: string;
      creator_fee_usd: number;
      created_at: string;
    }>(
      stmt(
        `SELECT id, idempotency_key, market_id, outcome, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, created_at
         FROM sparta_orders
         ORDER BY created_at DESC
         LIMIT 40`
      )
    );

    const marketMap = new Map(markets.map((m) => [m.id, m]));

    const orders: OrderReceipt[] = rows.map((r) => {
      const mk = marketMap.get(r.market_id);
      const outcome: "yes" | "no" = r.outcome === "no" ? "no" : "yes";
      const notionalUsd = r.amount_usd || 0;
      const creatorFeeUsd = r.creator_fee_usd || 0;
      return {
        orderId: r.id,
        idempotencyKey: r.idempotency_key,
        marketId: r.market_id,
        venue: mk?.venue ?? "pm-amm",
        side: "buy",
        outcome,
        status: "filled",
        shares: r.shares || 0,
        averagePrice: r.avg_price || 0.5,
        notionalUsd,
        fees: {
          takerBps: mk?.takerFeeBps ?? 50,
          totalUsd: Number(((notionalUsd * (mk?.takerFeeBps ?? 50)) / 10_000).toFixed(4)),
          creatorBps: mk?.creatorFeeBps ?? 10,
          creatorUsd: creatorFeeUsd,
          platformUsd: Number(Math.max(0, (notionalUsd * 0.005) - creatorFeeUsd).toFixed(4)),
        },
        creatorHandle: r.creator_handle || mk?.creatorHandle || "world.xyz",
        mode: "solana-devnet",
        createdAt: r.created_at,
      };
    });

    // Aggregate real D1 orders into live positions
    const posMap = new Map<string, Position>();
    for (const r of rows) {
      const mk = marketMap.get(r.market_id);
      const outcome: "yes" | "no" = r.outcome === "no" ? "no" : "yes";
      const key = `${r.market_id}:${outcome}`;
      const shares = r.shares || 0;
      const cost = r.amount_usd || 0;
      const currentPrice = mk ? (outcome === "yes" ? mk.yesPrice : mk.noPrice) : r.avg_price || 0.5;
      const existing = posMap.get(key);
      if (existing) {
        const totalShares = existing.shares + shares;
        const totalCost = existing.costBasisUsd + cost;
        existing.shares = Number(totalShares.toFixed(3));
        existing.costBasisUsd = Number(totalCost.toFixed(2));
        existing.avgEntryPrice = totalShares > 0 ? Number((totalCost / totalShares).toFixed(4)) : existing.avgEntryPrice;
        existing.currentPrice = currentPrice;
        existing.marketValueUsd = Number((totalShares * currentPrice).toFixed(2));
        existing.unrealizedPnlUsd = Number((existing.marketValueUsd - existing.costBasisUsd).toFixed(2));
        existing.unrealizedPnlPct = Number(
          ((existing.unrealizedPnlUsd / Math.max(existing.costBasisUsd, 1)) * 100).toFixed(1)
        );
      } else {
        const mv = Number((shares * currentPrice).toFixed(2));
        const pnl = Number((mv - cost).toFixed(2));
        posMap.set(key, {
          id: `pos_${r.id}`,
          marketId: r.market_id,
          marketQuestion: mk?.question ?? r.market_id,
          venue: mk?.venue ?? "pm-amm",
          outcome,
          shares: Number(shares.toFixed(3)),
          avgEntryPrice: r.avg_price || currentPrice,
          currentPrice,
          costBasisUsd: Number(cost.toFixed(2)),
          marketValueUsd: mv,
          unrealizedPnlUsd: pnl,
          unrealizedPnlPct: Number(((pnl / Math.max(cost, 1)) * 100).toFixed(1)),
          openedAt: r.created_at,
          mode: "solana-devnet",
        });
      }
    }

    return { orders, positions: Array.from(posMap.values()) };
  } catch {
    return { orders: [], positions: [] };
  }
}

export async function buildLiveFeedPosts(
  markets: Market[],
  options?: { forceRefresh?: boolean }
): Promise<SocialPost[]> {
  const [d1Rows, liveNews] = await Promise.all([
    fetchPostsFromD1(),
    fetchLiveSportsNews(options).catch(() => []),
  ]);

  const userPosts = mapD1PostsToSocial(d1Rows);
  const newsPosts = mapLiveNewsToFeedPosts(liveNews, markets);

  // Ensure EVERY launched Solana Devnet market (sparta_pmamm_markets) is clearly
  // represented in the feed even if no user post or breaking news story tagged it yet.
  const representedMarketIds = new Set<string>();
  for (const post of userPosts) {
    for (const id of post.taggedMarketIds) representedMarketIds.add(id);
  }
  for (const post of newsPosts) {
    for (const id of post.taggedMarketIds) representedMarketIds.add(id);
  }

  const launchedMarketPosts: SocialPost[] = markets
    .filter(
      (m) =>
        m.venue === "pm-amm" &&
        m.status !== "resolved" &&
        m.status !== "void" &&
        !representedMarketIds.has(m.id)
    )
    .map((m) => ({
      id: `pmamm-post-${m.id}`,
      authorHandle: m.creatorHandle || "sparta_trader",
      authorName: m.creatorHandle ? `@${m.creatorHandle}` : "SPARTA Live",
      authorTier: "Verified",
      brierScore: 0.14,
      body: `Live Solana Devnet market (${m.league}): "${m.question}" — 1-click Yes/No trading open now.`,
      taggedMarketIds: [m.id],
      likes: 0,
      replies: 0,
      createdAt: m.createdAt,
    }));

  // Real D1 user posts & launched Devnet markets first, followed by live multi-network sports news cards
  const combined = [...userPosts, ...launchedMarketPosts, ...newsPosts];
  const seen = new Set<string>();
  return combined.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}
