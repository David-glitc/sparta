import { rankMarkets } from "@/lib/ranking";
import type { Market, Match, SocialPost } from "@/lib/types";
import { hasInterests, type Interests, type Sport } from "./model";

// Pure ranking: no I/O, no clock unless passed in, so every rule here is unit-testable.

const SPORT_NAME: Record<Sport, string> = {
  football: "football",
  basketball: "basketball",
  tennis: "tennis",
  motorsport: "F1",
  esports: "UFC",
};

// Weights added on top of the base market score (which is roughly 0 to 1).
export const WEIGHTS = { team: 0.35, sport: 0.25, follow: 0.3 } as const;

export interface Affinity {
  score: number;
  reason?: string;
}

function teamHit(match: Match | undefined, i: Interests): string | undefined {
  if (!match) return undefined;
  for (const side of [match.home, match.away]) {
    if (i.teams.includes(side.abbr.toUpperCase())) return side.shortName || side.name;
  }
  return undefined;
}

// How well one market fits one visitor, and the honest one-line reason shown with it.
export function marketAffinity(m: Market, match: Match | undefined, i: Interests): Affinity {
  const team = teamHit(match, i);
  const follow = i.follows.includes(m.creatorHandle.toLowerCase());
  const sport = i.sports.includes(m.sport);

  const score = (team ? WEIGHTS.team : 0) + (follow ? WEIGHTS.follow : 0) + (sport ? WEIGHTS.sport : 0);
  const reason = team
    ? `Because you traded ${team}`
    : follow
      ? `From @${m.creatorHandle}, who you follow`
      : sport
        ? `Because you follow ${SPORT_NAME[m.sport]}`
        : undefined;

  return { score, reason };
}

export function personaliseMarkets(markets: Market[], matches: Match[], i: Interests): Market[] {
  // Base score: freshness, liquidity, movement, creator, time to close. Follows are the visitor's own.
  const ranked = rankMarkets(markets, matches, i.follows);
  if (!hasInterests(i)) return ranked;

  const byId = new Map(matches.map((m) => [m.id, m]));

  return ranked
    .map((m) => {
      const a = marketAffinity(m, m.matchId ? byId.get(m.matchId) : undefined, i);
      return { ...m, rankScore: Number(((m.rankScore ?? 0) + a.score).toFixed(4)), reason: a.reason };
    })
    .sort((a, b) => (b.rankScore ?? 0) - (a.rankScore ?? 0));
}

// Posts: recent first, lifted by who wrote them and by what they are about.
export function personalisePosts(
  posts: SocialPost[],
  markets: Market[],
  matches: Match[],
  i: Interests,
  nowMs: number
): SocialPost[] {
  if (!hasInterests(i)) return posts;

  const marketById = new Map(markets.map((m) => [m.id, m]));
  const matchById = new Map(matches.map((m) => [m.id, m]));

  const scored = posts.map((p, index) => {
    const ageHours = Math.max(0, nowMs - new Date(p.createdAt).getTime()) / 3_600_000;
    const recency = Math.exp(-ageHours / 12);
    const followed = i.follows.includes(p.authorHandle.toLowerCase());

    let best: Affinity = { score: 0 };
    for (const id of p.taggedMarketIds) {
      const m = marketById.get(id);
      if (!m) continue;
      const a = marketAffinity(m, m.matchId ? matchById.get(m.matchId) : undefined, i);
      if (a.score > best.score) best = a;
    }

    // Like X, a post from someone you follow needs no explanation.
    const reason = followed ? undefined : best.reason;

    return { post: { ...p, reason }, score: recency + (followed ? 0.6 : 0) + best.score, index };
  });

  return scored.sort((a, b) => b.score - a.score || a.index - b.index).map((s) => s.post);
}

// Matches: the visitor's teams first, then their sports; otherwise the original order.
export function personaliseMatches(matches: Match[], i: Interests): Match[] {
  if (!hasInterests(i)) return matches;

  const fit = (m: Match) => (teamHit(m, i) ? 2 : 0) + (i.sports.includes(m.sport) ? 1 : 0);

  return matches
    .map((m, index) => ({ m, index, fit: fit(m) }))
    .sort((a, b) => b.fit - a.fit || a.index - b.index)
    .map((x) => x.m);
}
