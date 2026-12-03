import type { Match } from "./types";

/**
 * Formats match score / outcome natively per sport so Formula 1, Tennis,
 * Boxing & UFC never render like a football 1–0 scoreline.
 */
export function formatMatchScoreBadge(match: Match): string {
  const slug = (match.leagueSlug || "").toLowerCase();
  const league = (match.league || "").toLowerCase();

  // Formula 1 / Motorsport -> Grid / Finish Position (P1 vs P2)
  if (match.sport === "motorsport" || slug === "f1" || league.includes("formula")) {
    if (match.home.score !== null && match.away.score !== null) {
      return `P${match.home.score} · P${match.away.score}`;
    }
    return match.status === "live" ? "ON TRACK" : "GRID";
  }

  // Boxing / UFC / Combat -> Round / Bout
  if (
    slug === "ufc" ||
    slug === "boxing" ||
    league.includes("ufc") ||
    league.includes("boxing") ||
    league.includes("mma")
  ) {
    if (match.status === "final") return "DEC / KO";
    if (match.status === "live") return match.clock || "LIVE BOUT";
    return "BOUT";
  }

  // Tennis -> Sets
  if (match.sport === "tennis" || slug === "atp" || slug === "wta") {
    if (match.home.score !== null && match.away.score !== null) {
      return `${match.home.score}–${match.away.score} sets`;
    }
    return "vs";
  }

  // Football & Basketball -> Native numeric scoreline
  if (match.home.score !== null && match.away.score !== null) {
    return `${match.home.score} – ${match.away.score}`;
  }
  return "vs";
}
