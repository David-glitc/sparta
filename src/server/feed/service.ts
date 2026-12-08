import { type Interests, type InterestsSpec, type Sport } from "./model";

// Reads the sports a visitor saved on their profile. Best effort: unknown or offline means none.
export interface SavedSports {
  forHandle(handle: string): Promise<Sport[]>;
}

export interface FeedService {
  interests(spec: InterestsSpec): Promise<Interests>;
}

export function newFeedService(saved: SavedSports): FeedService {
  return {
    // What the browser sent wins; the saved profile fills in sports when the browser has none
    // (a new device, or cleared storage).
    async interests(spec) {
      const sports = spec.sports.length > 0 || !spec.handle ? spec.sports : await saved.forHandle(spec.handle);

      return { sports, follows: spec.follows, teams: spec.teams };
    },
  };
}
