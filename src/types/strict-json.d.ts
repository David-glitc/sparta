// TypeScript's lib types Response.json(), Request.json() and JSON.parse() as returning `any`, which
// switches type checking off for everything built from an API response. These overloads come first
// in the merged interfaces, so the same calls now return `unknown` and each caller states (and
// checks) the shape it expects. Same technique as @total-typescript/ts-reset.
export {};

declare global {
  interface Body {
    json(): Promise<unknown>;
  }

  interface JSON {
    parse(text: string, reviver?: (this: unknown, key: string, value: unknown) => unknown): unknown;
  }
}
