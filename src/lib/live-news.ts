/**
 * SPARTA Multi-Network Live Sports Wire Aggregator
 * Pulls live breaking headlines in parallel from 5 verified sports networks:
 * ESPN, BBC Sport, Sky Sports, The Guardian, and CBS Sports.
 * Uses sub-second Stale-While-Revalidate (SWR) in-memory caching.
 */

import { arrayOf, field, optionalString, pickFields } from "@/lib/json-guards";

export const NEWS_NETWORKS = [
  "ESPN",
  "BBC Sport",
  "Sky Sports",
  "The Guardian",
  "CBS Sports",
] as const;

export type NewsNetwork = (typeof NEWS_NETWORKS)[number];

export type NewsSport = "Football" | "NBA" | "Formula 1" | "Tennis" | "UFC";

export interface LiveSportsNewsItem {
  id: string;
  sport: NewsSport;
  source: NewsNetwork;
  headline: string;
  description: string;
  publishedAt: string;
  url: string;
  imageUrl?: string;
}

const FEED_TIMEOUT_MS = 2_500;
const FRESH_TTL_MS = 20_000;
const STALE_TTL_MS = 120_000;
const MAX_ITEMS = 45;

const ESPN_NEWS_FEEDS: Array<{ sport: NewsSport; url: string }> = [
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=8" },
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/news?limit=6" },
  { sport: "NBA", url: "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=8" },
  { sport: "Formula 1", url: "https://site.api.espn.com/apis/site/v2/sports/racing/f1/news?limit=6" },
  { sport: "Tennis", url: "https://site.api.espn.com/apis/site/v2/sports/tennis/atp/news?limit=6" },
  { sport: "UFC", url: "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/news?limit=6" },
];

const RSS_NEWS_FEEDS: Array<{
  source: Exclude<NewsNetwork, "ESPN">;
  sport: NewsSport | "auto";
  url: string;
  fallbackUrl: string;
}> = [
  // BBC Sport
  {
    source: "BBC Sport",
    sport: "Football",
    url: "https://feeds.bbci.co.uk/sport/football/rss.xml",
    fallbackUrl: "https://www.bbc.com/sport/football",
  },
  {
    source: "BBC Sport",
    sport: "Formula 1",
    url: "https://feeds.bbci.co.uk/sport/formula1/rss.xml",
    fallbackUrl: "https://www.bbc.com/sport/formula1",
  },
  {
    source: "BBC Sport",
    sport: "Tennis",
    url: "https://feeds.bbci.co.uk/sport/tennis/rss.xml",
    fallbackUrl: "https://www.bbc.com/sport/tennis",
  },
  {
    source: "BBC Sport",
    sport: "NBA",
    url: "https://feeds.bbci.co.uk/sport/basketball/rss.xml",
    fallbackUrl: "https://www.bbc.com/sport/basketball",
  },
  {
    source: "BBC Sport",
    sport: "UFC",
    url: "https://feeds.bbci.co.uk/sport/mixed-martial-arts/rss.xml",
    fallbackUrl: "https://www.bbc.com/sport/mixed-martial-arts",
  },
  // Sky Sports
  {
    source: "Sky Sports",
    sport: "Football",
    url: "https://www.skysports.com/rss/12040",
    fallbackUrl: "https://www.skysports.com/football",
  },
  {
    source: "Sky Sports",
    sport: "Formula 1",
    url: "https://www.skysports.com/rss/12433",
    fallbackUrl: "https://www.skysports.com/f1",
  },
  {
    source: "Sky Sports",
    sport: "Tennis",
    url: "https://www.skysports.com/rss/12110",
    fallbackUrl: "https://www.skysports.com/tennis",
  },
  // The Guardian
  {
    source: "The Guardian",
    sport: "Football",
    url: "https://www.theguardian.com/football/rss",
    fallbackUrl: "https://www.theguardian.com/football",
  },
  {
    source: "The Guardian",
    sport: "auto",
    url: "https://www.theguardian.com/uk/sport/rss",
    fallbackUrl: "https://www.theguardian.com/uk/sport",
  },
  // CBS Sports
  {
    source: "CBS Sports",
    sport: "NBA",
    url: "https://www.cbssports.com/rss/headlines/nba/",
    fallbackUrl: "https://www.cbssports.com/nba/",
  },
  {
    source: "CBS Sports",
    sport: "UFC",
    url: "https://www.cbssports.com/rss/headlines/mma/",
    fallbackUrl: "https://www.cbssports.com/mma/",
  },
  {
    source: "CBS Sports",
    sport: "Football",
    url: "https://www.cbssports.com/rss/headlines/soccer/",
    fallbackUrl: "https://www.cbssports.com/soccer/",
  },
];

let newsCache: { fetchedAt: number; items: LiveSportsNewsItem[] } | null = null;
let refreshPromise: Promise<LiveSportsNewsItem[]> | null = null;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    });
}

function cleanRssText(raw: string): string {
  // Strip CDATA wrappers, decode entities, remove HTML tags, decode once more for encoded HTML
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1");
  const decodedOnce = decodeXmlEntities(withoutCdata);
  const withoutTags = decodedOnce.replace(/<[^>]+>/g, " ");
  return decodeXmlEntities(withoutTags).replace(/\s+/g, " ").trim();
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(re);
  return match?.[1] ?? "";
}

function extractImageUrl(block: string): string | undefined {
  // Prefer media:content (choose widest if multiple exist, e.g., Guardian), then media:thumbnail, then enclosure
  const mediaMatches = Array.from(
    block.matchAll(/<media:(?:content|thumbnail)\b([^>]*?)\/?>/gi)
  );
  let bestUrl: string | undefined;
  let bestWidth = -1;

  for (const m of mediaMatches) {
    const attrs = m[1] || "";
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    if (!urlMatch) continue;
    const candidate = decodeXmlEntities((urlMatch[1] ?? "").trim());
    if (!/^https?:\/\//i.test(candidate)) continue;
    const widthMatch = attrs.match(/\bwidth=["'](\d+)["']/i);
    const width = widthMatch ? Number(widthMatch[1]) : 0;
    if (!bestUrl || width > bestWidth) {
      bestUrl = candidate;
      bestWidth = width;
    }
  }
  if (bestUrl) return bestUrl;

  const enclosureMatch = block.match(/<enclosure\b([^>]*?)\/?>/i);
  if (enclosureMatch) {
    const attrs = enclosureMatch[1] || "";
    const urlMatch = attrs.match(/\burl=["']([^"']+)["']/i);
    const typeMatch = attrs.match(/\btype=["']([^"']+)["']/i);
    if (urlMatch) {
      const candidate = decodeXmlEntities((urlMatch[1] ?? "").trim());
      const isImageType = !typeMatch || (typeMatch[1] ?? "").toLowerCase().startsWith("image/");
      if (isImageType && /^https?:\/\//i.test(candidate)) {
        return candidate;
      }
    }
  }

  return undefined;
}

function inferSportFromText(text: string): NewsSport {
  const lower = text.toLowerCase();
  if (
    /\b(f1|formula 1|formula one|grand prix|verstappen|hamilton|norris|leclerc|ferrari|mclaren|red bull racing|mercedes)\b/.test(
      lower
    )
  ) {
    return "Formula 1";
  }
  if (
    /\b(tennis|wimbledon|roland garros|french open|us open|australian open|atp|wta|alcaraz|sinner|djokovic|swiatek|gauff)\b/.test(
      lower
    )
  ) {
    return "Tennis";
  }
  if (
    /\b(nba|basketball|lakers|celtics|warriors|knicks|bucks|nuggets|lebron|curry|tatum|jokic|wembanyama)\b/.test(
      lower
    )
  ) {
    return "NBA";
  }
  if (/\b(ufc|mma|mixed martial arts|octagon|bellator|topuria|makhachev|pereira|aspinall|boxing)\b/.test(lower)) {
    return "UFC";
  }
  return "Football";
}

function stableId(source: NewsNetwork, rawKey: string): string {
  const prefix = source.toLowerCase().replace(/[^a-z0-9]+/g, "");
  let hash = 2166136261;
  for (let i = 0; i < rawKey.length; i++) {
    hash ^= rawKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${prefix}-${(hash >>> 0).toString(36)}`;
}

function parseIsoDate(raw: string): string {
  if (!raw) return new Date().toISOString();
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return new Date().toISOString();
  return new Date(parsed).toISOString();
}

function parseRssXml(
  xml: string,
  source: Exclude<NewsNetwork, "ESPN">,
  sport: NewsSport | "auto",
  fallbackUrl: string
): LiveSportsNewsItem[] {
  const itemMatches = Array.from(xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi));
  const items: LiveSportsNewsItem[] = [];

  for (const match of itemMatches.slice(0, 10)) {
    const block = match[1] || "";
    const headline = cleanRssText(extractTag(block, "title"));
    if (!headline) continue;

    const rawDesc = extractTag(block, "description");
    const description = truncateText(cleanRssText(rawDesc), 240);
    const rawLink = cleanRssText(extractTag(block, "link"));
    const url = /^https?:\/\//i.test(rawLink) ? rawLink : fallbackUrl;
    const rawDate = cleanRssText(extractTag(block, "pubDate"));
    const publishedAt = parseIsoDate(rawDate);
    const imageUrl = extractImageUrl(block);
    const resolvedSport: NewsSport =
      sport === "auto" ? inferSportFromText(`${headline} ${description}`) : sport;

    items.push({
      id: stableId(source, url !== fallbackUrl ? url : headline),
      sport: resolvedSport,
      source,
      headline,
      description,
      publishedAt,
      url,
      imageUrl,
    });
  }

  return items;
}

async function fetchWithTimeout(url: string, accept: string): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => { controller.abort(); }, FEED_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: accept,
        "User-Agent": "SPARTA-LiveWire/1.0 (+https://sparta.app)",
      },
    });
    return res.ok ? res : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface EspnArticle {
  headline: string;
  dataSourceIdentifier?: string;
  description?: string;
  published?: string;
  url?: string;
  imageUrl?: string;
}

/** An ESPN news article; one without a headline is dropped. */
function readEspnArticle(value: unknown): EspnArticle | undefined {
  const a = pickFields(value, { headline: "string", dataSourceIdentifier: "string", description: "string", published: "string" });
  if (!a.headline) return undefined;
  return {
    ...a,
    headline: a.headline,
    url: optionalString(field(value, "links", "web", "href")),
    imageUrl: optionalString(field(value, "images", "0", "url")),
  };
}

async function fetchEspnFeed(feed: { sport: NewsSport; url: string }): Promise<LiveSportsNewsItem[]> {
  const res = await fetchWithTimeout(feed.url, "application/json");
  if (!res) return [];
  return arrayOf(field(await res.json(), "articles"), readEspnArticle).map((a, idx): LiveSportsNewsItem => {
    const headline = a.headline.trim();
    return {
      id: a.dataSourceIdentifier || stableId("ESPN", `${feed.sport}-${idx}-${headline}`),
      sport: feed.sport,
      source: "ESPN",
      headline,
      description: (a.description || "").trim(),
      publishedAt: parseIsoDate(a.published || ""),
      url: a.url || "https://www.espn.com",
      imageUrl: a.imageUrl,
    };
  });
}

async function fetchRssFeed(
  feed: (typeof RSS_NEWS_FEEDS)[number]
): Promise<LiveSportsNewsItem[]> {
  const res = await fetchWithTimeout(
    feed.url,
    "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
  );
  if (!res) return [];
  const xml = await res.text();
  if (!xml) return [];
  return parseRssXml(xml, feed.source, feed.sport, feed.fallbackUrl);
}

function normalizeHeadline(headline: string): string {
  return headline
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function balanceByNetwork(items: LiveSportsNewsItem[], limit: number): LiveSportsNewsItem[] {
  // Group already newest-first items by network and round-robin pick so every live outlet is represented
  const buckets = new Map<NewsNetwork, LiveSportsNewsItem[]>();
  for (const net of NEWS_NETWORKS) buckets.set(net, []);
  for (const item of items) {
    buckets.get(item.source)?.push(item);
  }

  const activeQueues = NEWS_NETWORKS.map((net) => buckets.get(net) || []).filter(
    (q) => q.length > 0
  );
  if (activeQueues.length === 0) return [];

  const selected: LiveSportsNewsItem[] = [];
  let round = 0;
  while (selected.length < limit) {
    let addedInRound = false;
    for (const queue of activeQueues) {
      const item = queue[round];
      if (item && selected.length < limit) {
        selected.push(item);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  // Final chronological sort (newest first)
  selected.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
  return selected;
}

async function fetchAllNetworks(): Promise<LiveSportsNewsItem[]> {
  const results = await Promise.allSettled([
    ...ESPN_NEWS_FEEDS.map((feed) => fetchEspnFeed(feed)),
    ...RSS_NEWS_FEEDS.map((feed) => fetchRssFeed(feed)),
  ]);

  const rawItems: LiveSportsNewsItem[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value.length > 0) {
      rawItems.push(...r.value);
    }
  }

  rawItems.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  const seen = new Set<string>();
  const unique: LiveSportsNewsItem[] = [];
  for (const item of rawItems) {
    const key = normalizeHeadline(item.headline);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  const balanced = balanceByNetwork(unique, MAX_ITEMS);
  if (balanced.length > 0 || !newsCache) {
    newsCache = { fetchedAt: Date.now(), items: balanced };
  }
  return newsCache.items;
}

function triggerBackgroundRefresh(): Promise<LiveSportsNewsItem[]> {
  if (!refreshPromise) {
    refreshPromise = fetchAllNetworks().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function fetchLiveSportsNews(options?: {
  forceRefresh?: boolean;
}): Promise<LiveSportsNewsItem[]> {
  if (options?.forceRefresh) {
    return triggerBackgroundRefresh();
  }

  if (newsCache) {
    const age = Date.now() - newsCache.fetchedAt;
    if (age < FRESH_TTL_MS) {
      return newsCache.items;
    }
    if (age < STALE_TTL_MS) {
      // Sub-second SWR: return cached items immediately while refreshing in background
      triggerBackgroundRefresh().catch(() => {});
      return newsCache.items;
    }
  }

  return triggerBackgroundRefresh();
}
