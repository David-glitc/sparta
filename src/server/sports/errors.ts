export class SportsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SportsError";
  }
}

export const ErrIndexUnavailable = new SportsError("sports index unavailable");
export const ErrInvalidCursor = new SportsError("invalid cursor");
export const ErrInvalidParam = new SportsError("invalid parameter");
export const ErrLeagueNotFound = new SportsError("league not found");
export const ErrFixtureNotFound = new SportsError("fixture not found");
export const ErrTeamNotFound = new SportsError("team not found");
export const ErrStandingsNotFound = new SportsError("standings not found");
export const ErrUnauthorized = new SportsError("unauthorized");
