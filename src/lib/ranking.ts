import { type Market, type Match } from "./types";

/**
 * SPARTA Feed Ranking Engine (Spec Section 03):
 *
 * rank = 0.30 * freshness
 *      + 0.22 * liquidity
 *      + 0.18 * follow_affinity
 *      + 0.15 * price_movement
 *      + 0.10 * creator_score
 *      + 0.05 * time_to_close_fit
 *      - penalties
 */

export function rankMarkets(
  markets: Market[],
  matches: Match[],
  followedHandles: string[] = []
): Market[] {
  const now = Date.now();
  const matchMap = new Map(matches.map((m) => [m.id, m]));

  return markets
    .map((m) => {
      const match = m.matchId ? matchMap.get(m.matchId) : undefined;
      const isLive = match?.status === "live";

      // 1. Freshness: 20-min half-life for live, 6-hour half-life for upcoming
      const ageMs = Math.max(now - new Date(m.createdAt).getTime(), 0);
      const halfLifeMs = isLive ? 20 * 60_000 : 6 * 3600_000;
      const freshness = isLive ? 0.95 : Math.exp(-Math.LN2 * (ageMs / halfLifeMs));

      // 2. Liquidity: log-scaled against $100k reference
      const liquidity = Math.min(Math.log10(Math.max(m.liquidity, 10)) / 5, 1);

      // 3. Follow affinity
      const followAffinity = followedHandles.includes(m.creatorHandle) ? 1.0 : 0.35;

      // 4. Price movement (abs 24h delta scaled to 20c = 1.0)
      const priceMovement = Math.min(Math.abs(m.priceChange24h) / 0.2, 1);

      // 5. Creator score
      const creatorScore =
        m.creatorTier === "Partner"
          ? 0.95
          : m.creatorTier === "Verified"
            ? 0.85
            : m.creatorTier === "Venue"
              ? 0.78
              : 0.6;

      // 6. Time-to-close fit (sweet spot: 15 min to 24h)
      const hoursToClose = (new Date(m.closeAt).getTime() - now) / 3600_000;
      const timeFit =
        hoursToClose <= 0
          ? 0
          : hoursToClose <= 24
            ? 0.95
            : hoursToClose <= 72
              ? 0.7
              : 0.4;

      // Penalties (Spec Section 03) — never penalize freshly launched SPARTA Devnet pools
      let penalties = 0;
      if (m.volume24h < 500 && m.status !== "commit_vault" && m.venue !== "pm-amm") penalties += 0.25;
      if (m.status === "resolved" || m.status === "void") penalties += 0.8;

      const score =
        0.3 * freshness +
        0.22 * liquidity +
        0.18 * followAffinity +
        0.15 * priceMovement +
        0.1 * creatorScore +
        0.05 * timeFit -
        penalties;

      return {
        ...m,
        rankScore: Number(score.toFixed(4)),
        rankBreakdown: {
          freshness: Number((0.3 * freshness).toFixed(3)),
          liquidity: Number((0.22 * liquidity).toFixed(3)),
          followAffinity: Number((0.18 * followAffinity).toFixed(3)),
          priceMovement: Number((0.15 * priceMovement).toFixed(3)),
          creatorScore: Number((0.1 * creatorScore).toFixed(3)),
          timeFit: Number((0.05 * timeFit).toFixed(3)),
          penalties: Number(penalties.toFixed(3)),
        },
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore);
}
