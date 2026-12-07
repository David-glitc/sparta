import { fetchPostsFromD1 } from "@/lib/d1";
import {
  fetchLiveSportsNews,
  type LiveSportsNewsItem,
  type NewsNetwork,
} from "@/lib/live-news";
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
    let tagged: string[] = [];
    try {
      tagged = JSON.parse(r.tagged_markets || "[]");
    } catch {
      tagged = [];
    }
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

const NEWS_STOPWORDS = new Set([
  "with", "from", "that", "this", "over", "will", "after", "report", "reports",
  "match", "matches", "game", "games", "win", "wins", "winning", "loss", "losses",
  "lose", "losing", "draw", "beat", "beats", "into", "have", "been", "were", "they",
  "their", "them", "what", "when", "where", "which", "while", "about", "could",
  "would", "should", "there", "these", "those", "than", "then", "also", "more",
  "most", "some", "such", "only", "just", "very", "even", "back", "down", "make",
  "made", "take", "took", "give", "gave", "good", "best", "last", "next", "first",
  "second", "third", "still", "says", "said", "told", "amid", "before", "during",
  "under", "against", "between", "through", "without", "because", "being", "other",
  "year", "years", "week", "weeks", "time", "today", "tonight", "ahead", "since",
  "until", "going", "come", "coming", "look", "looking", "want", "wants", "need",
  "needs", "know", "think", "score", "scores", "scoring", "goal", "goals", "point",
  "points", "play", "plays", "player", "players", "team", "teams", "club", "clubs",
  "coach", "manager", "season", "league", "sport", "sports", "live", "news",
  "update", "latest", "breaking", "final", "finals", "round", "title", "star",
  "stars", "injury", "injured", "return", "returns", "deal", "sign", "signs",
  "signed", "contract", "trade", "transfer", "draft", "open", "close", "home",
  "away", "half", "full", "high", "total", "spread", "moneyline", "odds", "market",
  "world", "espn", "football", "soccer", "basketball", "tennis", "motorsport",
  "formula", "racing", "esports", "combat",
]);

function extractMeaningfulTokens(text: string): Set<string> {
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const parts = normalized.split(/[^a-z0-9]+/);
  const tokens = new Set<string>();
  for (const part of parts) {
    if (part.length < 4) continue;
    if (/^\d+$/.test(part)) continue;
    if (NEWS_STOPWORDS.has(part)) continue;
    tokens.add(part);
  }
  return tokens;
}

export function mapLiveNewsToFeedPosts(news: LiveSportsNewsItem[], markets: Market[]): SocialPost[] {
  return news.map((item) => {
    const marketSport = NEWS_SPORT_TO_MARKET_SPORT[item.sport];
    const matchingMarkets = markets.filter((m) => m.sport === marketSport && m.status !== "resolved");
    const newsTokens = extractMeaningfulTokens(`${item.headline} ${item.description ?? ""}`);

    let bestMarket: Market | undefined;
    let bestScore = 0;

    if (newsTokens.size > 0 && matchingMarkets.length > 0) {
      for (const market of matchingMarkets) {
        const questionTokens = extractMeaningfulTokens(market.question);
        const leagueTokens = extractMeaningfulTokens(market.league);
        let overlapCount = 0;
        let weightedScore = 0;

        for (const token of newsTokens) {
          if (questionTokens.has(token)) {
            overlapCount += 1;
            weightedScore += 2;
          } else if (leagueTokens.has(token)) {
            overlapCount += 1;
            weightedScore += 1;
          }
        }

        if (overlapCount >= 1) {
          if (
            weightedScore > bestScore ||
            (weightedScore === bestScore &&
              bestMarket &&
              market.volume24h > bestMarket.volume24h)
          ) {
            bestScore = weightedScore;
            bestMarket = market;
          }
        }
      }
    }

    const attachedIds = bestMarket ? [bestMarket.id] : [];

    const sourceName = item.source || "ESPN";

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
      const notionalUsd = Number(r.amount_usd) || 0;
      const creatorFeeUsd = Number(r.creator_fee_usd) || 0;
      return {
        orderId: r.id,
        idempotencyKey: r.idempotency_key,
        marketId: r.market_id,
        venue: mk?.venue ?? "pm-amm",
        side: "buy",
        outcome,
        status: "filled",
        shares: Number(r.shares) || 0,
        averagePrice: Number(r.avg_price) || 0.5,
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
      const shares = Number(r.shares) || 0;
      const cost = Number(r.amount_usd) || 0;
      const currentPrice = mk ? (outcome === "yes" ? mk.yesPrice : mk.noPrice) : Number(r.avg_price) || 0.5;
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
          avgEntryPrice: Number(r.avg_price) || currentPrice,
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

  // Real D1 user posts first (newest first), followed by live breaking multi-network sports news cards
  const combined = [...userPosts, ...newsPosts];
  const seen = new Set<string>();
  return combined.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}
