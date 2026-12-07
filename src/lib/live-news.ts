/**
 * SPARTA Live Sports News Aggregator (Real ESPN Public News Feeds)
 * Pulls live breaking headlines across Football, NBA, Formula 1, Tennis, and UFC.
 */

export interface LiveSportsNewsItem {
  id: string;
  sport: "Football" | "NBA" | "Formula 1" | "Tennis" | "UFC";
  headline: string;
  description: string;
  publishedAt: string;
  url: string;
  imageUrl?: string;
}

const ESPN_NEWS_FEEDS: Array<{
  sport: LiveSportsNewsItem["sport"];
  url: string;
}> = [
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=8" },
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/news?limit=6" },
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/news?limit=5" },
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/news?limit=4" },
  { sport: "Football", url: "https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/news?limit=4" },
  { sport: "NBA", url: "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=8" },
  { sport: "Formula 1", url: "https://site.api.espn.com/apis/site/v2/sports/racing/f1/news?limit=6" },
  { sport: "Tennis", url: "https://site.api.espn.com/apis/site/v2/sports/tennis/atp/news?limit=6" },
  { sport: "Tennis", url: "https://site.api.espn.com/apis/site/v2/sports/tennis/wta/news?limit=4" },
  { sport: "UFC", url: "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/news?limit=6" },
];

let newsCache: { fetchedAt: number; items: LiveSportsNewsItem[] } | null = null;
const NEWS_TTL_MS = 90_000;

export async function fetchLiveSportsNews(): Promise<LiveSportsNewsItem[]> {
  if (newsCache && Date.now() - newsCache.fetchedAt < NEWS_TTL_MS) {
    return newsCache.items;
  }

  const results = await Promise.allSettled(
    ESPN_NEWS_FEEDS.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(feed.url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timer);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        articles?: Array<{
          dataSourceIdentifier?: string;
          headline?: string;
          description?: string;
          published?: string;
          links?: { web?: { href?: string } };
          images?: Array<{ url?: string }>;
        }>;
      };
      return (data.articles ?? []).map((a, idx): LiveSportsNewsItem => ({
        id: a.dataSourceIdentifier || `${feed.sport}-${idx}`,
        sport: feed.sport,
        headline: a.headline || "Live sports update",
        description: a.description || "",
        publishedAt: a.published || new Date().toISOString(),
        url: a.links?.web?.href || "https://www.espn.com",
        imageUrl: a.images?.[0]?.url,
      }));
    })
  );

  const items: LiveSportsNewsItem[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") items.push(...r.value);
  }

  items.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const seen = new Set<string>();
  const unique = items.filter((item) => {
    const key = item.headline.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  newsCache = { fetchedAt: Date.now(), items: unique.slice(0, 40) };
  return newsCache.items;
}
