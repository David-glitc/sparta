import { getDb } from "@/server/db";
import { newEspnProvider } from "./espn";
import { ErrIndexUnavailable } from "./errors";
import { newRepository } from "./repository";
import { type IngestLimits, type SportsService, newSportsService } from "./service";

export const ESPN_BASE_URL = "https://site.api.espn.com/apis";

// Sized for the Workers paid plan's subrequest ceiling with headroom; a run that hits the budget
// stops early and the next minute's run picks up from the stored cursors.
export const INGEST_LIMITS: IngestLimits = {
  fetchBudget: 40,
  maxTeamLists: 2,
  maxStandings: 3,
  maxRosters: 8,
};

export function sportsService(): SportsService {
  const db = getDb();
  if (!db) throw ErrIndexUnavailable;
  const baseUrl = process.env.SPORTS_PROVIDER_BASE_URL || ESPN_BASE_URL;

  return newSportsService(newRepository(db), (budget) => newEspnProvider(baseUrl, budget), INGEST_LIMITS);
}
