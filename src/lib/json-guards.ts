// Narrowing helpers for data whose shape we don't control: API responses, request bodies,
// localStorage and JSON stored in D1 text columns. JSON.parse and Body.json() return `unknown`
// here (see src/types/strict-json.d.ts), so callers check the shape instead of trusting it.

export type JsonRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The value as a record, or an empty one when it isn't an object. */
export function asRecord(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}

/** Only the string items of an array; anything that isn't an array gives []. */
export function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** Parses a JSON array of strings, as stored in D1 text columns. Bad JSON gives []. */
export function parseStringArray(text: string | null | undefined): string[] {
  if (!text) return [];
  try {
    return stringArray(JSON.parse(text));
  } catch {
    return [];
  }
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * An array field of a response from one of our own API routes, or undefined when it's missing
 * (an error body, a 500 page). The items are trusted to match T because our server produced them;
 * use the checking helpers above for anything from outside.
 */
export function ownArrayField<T>(body: unknown, key: string): T[] | undefined {
  const value = asRecord(body)[key];
  return Array.isArray(value) ? (value as T[]) : undefined;
}

/**
 * The body of a response from one of our own API routes, typed as the route's response shape with
 * every field optional, so callers still handle an error body or a field the route left out.
 * Non-object bodies (null from a failed fetch, an HTML error page) give {}.
 */
export function ownApiBody<T extends object>(body: unknown): Partial<T> {
  return isRecord(body) ? (body as Partial<T>) : {};
}
