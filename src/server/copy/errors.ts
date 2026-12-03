export class CopyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CopyError";
  }
}

export const ErrCopyUnavailable = new CopyError("copy trading unavailable");
export const ErrInvalidHandle = new CopyError("invalid handle");
export const ErrSelfCopy = new CopyError("you cannot copy yourself");
export const ErrInvalidAmount = new CopyError("per-trade amount must be $1–$500 and the budget $5–$5,000, at least one trade");
export const ErrInvalidMaxPrice = new CopyError("max price must be between 5¢ and 99¢");
export const ErrInvalidStatus = new CopyError("invalid status");
export const ErrTooManyFollows = new CopyError("you can copy at most 20 traders at once");
export const ErrFollowNotFound = new CopyError("copy settings not found");
