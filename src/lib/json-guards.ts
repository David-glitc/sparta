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

/**
 * Checks one untrusted value and returns it typed, or undefined when it doesn't have the expected
 * shape. Responses from outside services are read through these instead of being cast.
 */
export type Reader<T> = (value: unknown) => T | undefined;

/**
 * The value at a path of keys, or undefined as soon as a step is missing. A key steps into an object
 * by name or into an array by index ("0" is the first item).
 */
export function field(value: unknown, ...keys: string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (Array.isArray(current)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0) return undefined;
      current = current[index];
    } else if (isRecord(current)) {
      current = current[key];
    } else {
      return undefined;
    }
  }
  return current;
}

/** The items of an array that the reader accepts; anything that isn't an array gives []. */
export function arrayOf<T>(value: unknown, read: Reader<T>): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    const checked = read(item);
    if (checked !== undefined) out.push(checked);
  }
  return out;
}

/** A number, or a numeric string as some APIs send amounts; anything else gives undefined. */
export function numberOrNumericString(value: unknown): number | string | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return value;
  return undefined;
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** What pickFields accepts for one field: a primitive kind, a string array, or a list of allowed values. */
export type FieldKind = "string" | "number" | "boolean" | "string[]" | readonly string[];

type FieldValue<K> = K extends "string"
  ? string
  : K extends "number"
    ? number
    : K extends "boolean"
      ? boolean
      : K extends "string[]"
        ? string[]
        : K extends readonly (infer E)[]
          ? E
          : never;

export type PickedFields<S extends Record<string, FieldKind>> = { [K in keyof S]?: FieldValue<S[K]> };

/**
 * Reads the fields an untrusted JSON object (usually a request body) is expected to have. A field is
 * kept only when its value has the declared kind (numbers must be finite; a string array keeps only
 * its string items; an allowed-values list keeps only one of those values); otherwise it is left out,
 * exactly as if the client hadn't sent it.
 *
 *   const body = pickFields(await req.json(), { email: "string", outcome: ["yes", "no"] });
 */
export function pickFields<const S extends Record<string, FieldKind>>(value: unknown, spec: S): PickedFields<S> {
  const record = asRecord(value);
  const out: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const v = record[key];
    if (typeof kind !== "string") {
      if (typeof v === "string" && kind.includes(v)) out[key] = v;
    } else if (kind === "string[]") {
      if (Array.isArray(v)) out[key] = stringArray(v);
    } else if (kind === "number") {
      if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
    } else if (typeof v === kind) {
      out[key] = v;
    }
  }
  // Each key in `out` was checked against its kind above, which is what PickedFields<S> describes.
  return out as PickedFields<S>;
}

/**
 * An array field of a response from one of our own API routes, or undefined when it's missing
 * (an error body, a 500 page). The items are trusted to match T because our server produced them;
 * use the checking helpers above for anything from outside.
 */
// T is the caller's statement of what the route returns; there is nothing to infer it from.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function ownArrayField<T>(body: unknown, key: string): T[] | undefined {
  const value = asRecord(body)[key];
  return Array.isArray(value) ? (value as T[]) : undefined;
}

/**
 * JSON this app wrote itself, such as a D1 text column filled by our own ingest, typed by its writer.
 * Like ownArrayField, this trusts our own code rather than checking; never use it for outside input.
 * Bad JSON throws, as JSON.parse does.
 */
// T is the writer's statement of what it stored; there is nothing to infer it from.
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function parseOwnJson<T>(text: string): T {
  // The one sanctioned cast: see the doc comment above.
  // eslint-disable-next-line no-restricted-syntax
  return JSON.parse(text) as T;
}

/**
 * The body of a response from one of our own API routes, typed as the route's response shape with
 * every field optional, so callers still handle an error body or a field the route left out.
 * Non-object bodies (null from a failed fetch, an HTML error page) give {}.
 */
export function ownApiBody<T extends object>(body: unknown): Partial<T> {
  return isRecord(body) ? (body as Partial<T>) : {};
}
