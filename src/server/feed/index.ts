import { socialDaos } from "@/server/social";
import { type Sport, SPORTS } from "./model";
import { type FeedService, newFeedService, type SavedSports } from "./service";

const savedSports: SavedSports = {
  async forHandle(handle) {
    try {
      const row = await socialDaos()?.profiles.getByHandle(handle);
      const parsed: unknown = JSON.parse(row?.favorite_sports || "[]");

      return Array.isArray(parsed) ? parsed.filter((s): s is Sport => (SPORTS as readonly string[]).includes(s)) : [];
    } catch {
      return [];
    }
  },
};

// The single wiring point for feed personalisation.
export function feedService(): FeedService {
  return newFeedService(savedSports);
}

export { parseInterests } from "./params";
export { hasInterests, NO_INTERESTS } from "./model";
export { personaliseMarkets, personaliseMatches, personalisePosts } from "./recommend";
