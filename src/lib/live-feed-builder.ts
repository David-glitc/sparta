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
import type { CreatorAccrual, Market, OrderReceipt, Position, SocialPost } from "@/lib/types";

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

const VENUE_FALLBACK_HANDLES = new Set([
  "polymarket",
  "world.xyz",
  "kalshi",
  "sparta_trader",
  "alex_sports",
]);

function isPlaceholderWalletAddress(w: string | null | undefined): boolean {
  if (!w) return true;
  const trimmed = w.trim();
  return !trimmed || trimmed === "7xSP...9kR2" || trimmed.includes("...") || trimmed.length < 12;
}

function matchOrderMarket(
  rawMarketId: string,
  markets: Market[],
  marketById: Map<string, Market>
): Market | undefined {
  const exact = marketById.get(rawMarketId);
  if (exact) return exact;
  // Support legacy pmamm-* and numeric/alphanumeric suffix IDs
  const suffixMatch = rawMarketId.match(/([a-z0-9]{2,6})$/i);
  const suffix = suffixMatch?.[1]?.toLowerCase();
  if (suffix) {
    const bySuffix = markets.find(
      (m) => m.id.endsWith(`-${suffix}`) || m.id.endsWith(suffix)
    );
    if (bySuffix) return bySuffix;
  }
  return undefined;
}

interface RawOrderFeedRow {
  id: string;
  market_id: string;
  outcome: string;
  side?: string | null;
  amount_usd: number;
  shares: number;
  avg_price: number;
  creator_handle: string;
  wallet_address?: string | null;
  tx_signature?: string | null;
  created_at: string;
}

export async function fetchLiveTradePostsFromD1(markets: Market[]): Promise<SocialPost[]> {
  const db = getDb();
  if (!db || markets.length === 0) return [];

  try {
    let rows: RawOrderFeedRow[] = [];
    try {
      rows = await db.all<RawOrderFeedRow>(
        stmt(
          `SELECT id, market_id, outcome, side, amount_usd, shares, avg_price, creator_handle, wallet_address, tx_signature, created_at
           FROM sparta_orders
           ORDER BY created_at DESC
           LIMIT 12`
        )
      );
    } catch {
      rows = await db.all<RawOrderFeedRow>(
        stmt(
          `SELECT id, market_id, outcome, amount_usd, shares, avg_price, creator_handle, wallet_address, created_at
           FROM sparta_orders
           ORDER BY created_at DESC
           LIMIT 12`
        )
      );
    }

    if (rows.length === 0) return [];

    // Best-effort lookup of trader handles & display names across D1 tables
    const [streakRows, pmammRows, profileRows, onboardingRows] = await Promise.all([
      db
        .all<{ wallet_address: string; handle: string }>(
          stmt(
            `SELECT wallet_address, handle FROM sparta_streaks WHERE handle IS NOT NULL AND handle != ''`
          )
        )
        .catch(() => []),
      db
        .all<{ creator_wallet: string; creator_handle: string }>(
          stmt(
            `SELECT creator_wallet, creator_handle FROM sparta_pmamm_markets WHERE creator_wallet IS NOT NULL AND creator_wallet != ''`
          )
        )
        .catch(() => []),
      db
        .all<{ handle: string; display_name: string }>(
          stmt(`SELECT handle, display_name FROM sparta_profiles`)
        )
        .catch(() => []),
      db
        .all<{ handle: string }>(stmt(`SELECT handle FROM sparta_onboarding`))
        .catch(() => []),
    ]);

    const walletToHandle = new Map<string, string>();
    for (const row of pmammRows) {
      const clean = row.creator_handle.trim().replace(/^@/, "");
      if (row.creator_wallet && clean && !VENUE_FALLBACK_HANDLES.has(clean.toLowerCase())) {
        walletToHandle.set(row.creator_wallet, clean);
      }
    }
    for (const row of streakRows) {
      const clean = row.handle.trim().replace(/^@/, "");
      if (row.wallet_address && clean && !VENUE_FALLBACK_HANDLES.has(clean.toLowerCase())) {
        walletToHandle.set(row.wallet_address, clean);
      }
    }

    const handleToDisplayName = new Map<string, string>();
    for (const row of onboardingRows) {
      const clean = row.handle.trim().replace(/^@/, "");
      if (clean) handleToDisplayName.set(clean.toLowerCase(), `@${clean}`);
    }
    for (const row of profileRows) {
      const clean = row.handle.trim().replace(/^@/, "");
      if (clean && row.display_name.trim()) {
        handleToDisplayName.set(clean.toLowerCase(), row.display_name.trim());
      }
    }

    const marketById = new Map(markets.map((m) => [m.id, m]));
    const tradePosts: SocialPost[] = [];

    for (const r of rows) {
      const matchedMarket = matchOrderMarket(r.market_id, markets, marketById);
      if (!matchedMarket) continue;

      const rawWallet = typeof r.wallet_address === "string" ? r.wallet_address.trim() : "";
      const wallet = !isPlaceholderWalletAddress(rawWallet) ? rawWallet : undefined;
      const mappedHandle = wallet ? walletToHandle.get(wallet) : undefined;
      const rawCreator = r.creator_handle.trim().replace(/^@/, "");
      const usableCreator =
        rawCreator && !VENUE_FALLBACK_HANDLES.has(rawCreator.toLowerCase()) ? rawCreator : "";

      let authorHandle: string;
      let authorName: string;
      if (mappedHandle) {
        authorHandle = mappedHandle;
        authorName = handleToDisplayName.get(mappedHandle.toLowerCase()) ?? `@${mappedHandle}`;
      } else if (usableCreator) {
        authorHandle = usableCreator;
        authorName = handleToDisplayName.get(usableCreator.toLowerCase()) ?? `@${usableCreator}`;
      } else if (wallet) {
        authorHandle = `sol_${wallet.slice(0, 6).toLowerCase()}`;
        authorName = `${wallet.slice(0, 4)}…${wallet.slice(-4)}`;
      } else if (rawCreator && rawCreator.toLowerCase() !== "alex_sports") {
        authorHandle = rawCreator;
        authorName = handleToDisplayName.get(rawCreator.toLowerCase()) ?? `@${rawCreator}`;
      } else {
        authorHandle = "sparta_trader";
        authorName = "SPARTA Trader";
      }

      const side: "buy" | "sell" = r.side === "sell" ? "sell" : "buy";
      const outcome: "yes" | "no" = r.outcome === "no" ? "no" : "yes";
      const shares = r.shares || 0;
      const amountUsd = r.amount_usd || 0;
      const avgPrice =
        r.avg_price ||
        (outcome === "yes" ? matchedMarket.yesPrice : matchedMarket.noPrice);
      const priceCents = Math.max(1, Math.min(99, Math.round(avgPrice * 100)));
      const txSignature = r.tx_signature?.trim() || undefined;
      const actionVerb = side === "sell" ? "Sold" : "Bought";

      tradePosts.push({
        id: `trade-${r.id}`,
        authorHandle,
        authorName,
        authorTier: "Verified",
        brierScore: 0.15,
        body: `${actionVerb} ${shares.toFixed(1)} ${outcome.toUpperCase()} shares ($${amountUsd.toFixed(2)} @ ${priceCents}¢)`,
        taggedMarketIds: [matchedMarket.id],
        likes: 0,
        replies: 0,
        createdAt: r.created_at,
        txSignature,
        tradeCard: {
          side,
          outcome,
          shares: Number(shares.toFixed(2)),
          amountUsd: Number(amountUsd.toFixed(2)),
          avgPrice,
          walletAddress: wallet,
          txSignature,
        },
      });
    }

    return tradePosts;
  } catch {
    return [];
  }
}

export async function buildLiveFeedPosts(
  markets: Market[],
  options?: { forceRefresh?: boolean }
): Promise<SocialPost[]> {
  const [d1Rows, liveNews, tradePosts] = await Promise.all([
    fetchPostsFromD1(),
    fetchLiveSportsNews(options).catch(() => []),
    fetchLiveTradePostsFromD1(markets).catch(() => []),
  ]);

  const userPosts = mapD1PostsToSocial(d1Rows);
  const newsPosts = mapLiveNewsToFeedPosts(liveNews, markets);

  // Ensure EVERY launched Solana Devnet market (sparta_pmamm_markets) is clearly
  // represented in the feed even if no user post, live trade, or breaking news story tagged it yet.
  const representedMarketIds = new Set<string>();
  for (const post of userPosts) {
    for (const id of post.taggedMarketIds) representedMarketIds.add(id);
  }
  for (const post of tradePosts) {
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

  // Merge real user posts + live on-chain trades chronologically, then interleave with breaking 5-network news
  const communityPosts = [...userPosts, ...tradePosts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const interleaved: SocialPost[] = [];
  const take = (list: SocialPost[], index: number) => {
    const post = list[index];
    if (post) interleaved.push(post);
  };
  let cIdx = 0;
  let nIdx = 0;
  let lIdx = 0;
  while (cIdx < communityPosts.length || nIdx < newsPosts.length || lIdx < launchedMarketPosts.length) {
    // Up to 2 real community/trade items
    for (let k = 0; k < 2 && cIdx < communityPosts.length; k++) {
      take(communityPosts, cIdx++);
    }
    // 1 breaking sports news card
    if (nIdx < newsPosts.length) {
      take(newsPosts, nIdx++);
    }
    // 1 launched market post if any remain
    if (lIdx < launchedMarketPosts.length) {
      take(launchedMarketPosts, lIdx++);
    }
  }

  const seen = new Set<string>();
  return interleaved.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
}

/**
 * Aggregate live creator fee accruals (0.10% fee share) directly from confirmed D1 orders.
 */
export async function fetchLiveCreatorAccrualsFromD1(markets: Market[]): Promise<CreatorAccrual[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await db.all<{
      market_id: string;
      creator_handle: string;
      taker_volume_usd: number;
      accrued_usd: number;
      latest_at: string;
    }>(
      stmt(
        `SELECT market_id,
                creator_handle,
                SUM(amount_usd) AS taker_volume_usd,
                SUM(creator_fee_usd) AS accrued_usd,
                MAX(created_at) AS latest_at
         FROM sparta_orders
         GROUP BY market_id, creator_handle
         HAVING SUM(creator_fee_usd) > 0
         ORDER BY accrued_usd DESC
         LIMIT 40`
      )
    );

    const byId = new Map<string, Market>(markets.map((m) => [m.id, m]));
    const bySuffix = new Map<string, Market>();
    for (const m of markets) {
      const match = /-(\d+)$/.exec(m.id);
      if (match?.[1]) bySuffix.set(match[1], m);
    }

    const nowMs = Date.now();
    return rows.map((r, idx) => {
      const suffix = /-(\d+)$/.exec(r.market_id)?.[1];
      const matched = byId.get(r.market_id) ?? (suffix ? bySuffix.get(suffix) : undefined);
      const latestMs = new Date(r.latest_at).getTime();
      const isPayable = !Number.isNaN(latestMs) && nowMs - latestMs > 3600_000;
      const vestMs = !Number.isNaN(latestMs) ? latestMs + 86400_000 : nowMs + 86400_000;
      const handle = (r.creator_handle || matched?.creatorHandle || "sparta_creator")
        .replace(/^@/, "")
        .trim();
      return {
        id: `accrual_${idx}_${r.market_id}`,
        creatorHandle: handle,
        marketId: matched?.id ?? r.market_id,
        marketQuestion: matched?.question ?? r.market_id,
        takerVolumeUsd: Number((r.taker_volume_usd || 0).toFixed(2)),
        accruedUsd: Number((r.accrued_usd || 0).toFixed(4)),
        state: isPayable ? "payable" : "vesting",
        vestAt: new Date(vestMs).toISOString(),
        washRejectedUsd: 0,
      };
    });
  } catch {
    return [];
  }
}
