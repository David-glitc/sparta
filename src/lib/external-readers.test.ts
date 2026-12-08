// The readers that check outside API responses. ESPN can't be reached from every machine, so its
// readers are run through the real public functions with ESPN-shaped bodies and fetch stubbed.
import { describe, expect, it, vi } from "vitest";
import { readSimplePrices } from "@/lib/coingecko";
import { parseGammaList, readClobBook, readGammaEvent } from "@/lib/polymarket-api";
import { readAuthUser } from "@/lib/session";
import { readLamports, readSignatures, readTokenUiAmounts } from "@/lib/solana-rpc";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { newEspnProvider } from "@/server/sports/espn";
import type { League } from "@/server/sports/model";
import { FetchBudget } from "@/server/sports/provider";

function stubJson(body: unknown) {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))));
}

const competitor = (id: string, side: "home" | "away", name: string, score: string) => ({
  id,
  homeAway: side,
  score,
  team: { id, displayName: name, abbreviation: name.slice(0, 3).toUpperCase(), logo: `https://img.test/${id}.png` },
});

describe("Polymarket readers", () => {
  it("keeps an event's markets that have ids and numeric amounts, numbers or numeric strings", () => {
    const event = readGammaEvent({
      id: "e1",
      title: "Final",
      volume24hr: "1200.5",
      liquidity: "not a number",
      markets: [{ id: "m1", volume: 50, outcomes: '["Yes","No"]', closed: "no" }, { question: "no id" }, null],
    });
    expect(event).toEqual({
      id: "e1",
      title: "Final",
      volume24hr: "1200.5",
      markets: [{ id: "m1", volume: 50, outcomes: '["Yes","No"]' }],
    });
  });

  it("drops an event without a string id", () => {
    expect(readGammaEvent({ id: 7, markets: [] })).toBeUndefined();
  });

  it("reads a CLOB book and drops levels that aren't price/size strings", () => {
    expect(
      readClobBook({ bids: [{ price: "0.4", size: "10" }, { price: 0.4, size: "1" }], asks: "x", last_trade_price: "0.41" })
    ).toEqual({ bids: [{ price: "0.4", size: "10" }], asks: [], last_trade_price: "0.41" });
    expect(readClobBook("<html>")).toBeUndefined();
  });

  it("parses Gamma list strings, keeping numbers as strings", () => {
    expect(parseGammaList('["0.35", 0.65, null]')).toEqual(["0.35", "0.65"]);
    expect(parseGammaList("not json")).toEqual([]);
    expect(parseGammaList('{"a":1}')).toEqual([]);
  });
});

describe("CoinGecko reader", () => {
  it("keeps coins with a USD price and nulls the optional figures", () => {
    expect(
      readSimplePrices({ solana: { usd: 180, usd_24h_change: -2 }, broken: { usd: "180" }, other: 5 })
    ).toEqual({ solana: { usd: 180, usd_24h_change: -2, usd_24h_vol: null } });
    expect(readSimplePrices([])).toBeUndefined();
  });
});

describe("Solana RPC readers", () => {
  it("reads lamports from getBalance", () => {
    expect(readLamports({ context: { slot: 1 }, value: 5_000 })).toBe(5_000);
    expect(readLamports({ value: "5000" })).toBeUndefined();
  });

  it("reads each token account's UI amount, 0 when it has none", () => {
    const account = (uiAmount: unknown) => ({
      account: { data: { parsed: { info: { tokenAmount: { uiAmount } } } } },
    });
    expect(readTokenUiAmounts({ value: [account(12.5), account(null)] })).toEqual([12.5, 0]);
    expect(readTokenUiAmounts({ value: null })).toBeUndefined();
  });

  it("keeps signatures that have a slot", () => {
    expect(
      readSignatures([
        { signature: "abc", slot: 9, blockTime: 1700000000, err: null },
        { signature: "no-slot" },
        { signature: "def", slot: 10, err: { InstructionError: [0, "x"] } },
      ])
    ).toEqual([
      { signature: "abc", slot: 9, blockTime: 1700000000, err: null },
      { signature: "def", slot: 10, blockTime: null, err: { InstructionError: [0, "x"] } },
    ]);
    expect(readSignatures({})).toBeUndefined();
  });
});

describe("saved session reader", () => {
  it("reads a saved user and drops fields with the wrong type", () => {
    expect(
      readAuthUser({ handle: "kim", displayName: "Kim", avatarInitials: "K", authMethod: "google", email: 4 })
    ).toEqual({ handle: "kim", displayName: "Kim", avatarInitials: "K", authMethod: "google" });
  });

  it("treats a user missing a required field, or an unknown sign-in method, as no user", () => {
    expect(readAuthUser({ handle: "kim", displayName: "Kim", authMethod: "google" })).toBeUndefined();
    expect(readAuthUser({ handle: "kim", displayName: "Kim", avatarInitials: "K", authMethod: "email" })).toBeUndefined();
    expect(readAuthUser(null)).toBeUndefined();
  });
});

describe("ESPN scoreboard feed", () => {
  it("maps well-formed events and skips ones missing ids or team names", async () => {
    stubJson({
      events: [
        {
          id: "401",
          date: "2026-12-08T20:00Z",
          name: "Arsenal at Chelsea",
          status: { type: { state: "in", shortDetail: "55'" } },
          competitions: [
            {
              venue: { fullName: "Stamford Bridge" },
              competitors: [competitor("1", "home", "Chelsea", "1"), competitor("2", "away", "Arsenal", "2")],
              details: [],
            },
          ],
        },
        { id: "402", name: "no date", competitions: [] },
        {
          id: "403",
          date: "2026-12-08T20:00Z",
          name: "nameless team",
          competitions: [{ competitors: [competitor("3", "home", "Home", "0"), { id: "4", homeAway: "away", team: { id: "4" } }] }],
        },
      ],
    });

    const matches = await fetchLiveSportsMatches();
    const chelsea = matches.find((m) => m.providerId === "401" || m.id.includes("401"));
    expect(chelsea).toMatchObject({
      status: "live",
      clock: "55'",
      venueName: "Stamford Bridge",
      home: { name: "Chelsea", score: 1 },
      away: { name: "Arsenal", score: 2 },
    });
    expect(matches.some((m) => m.id.includes("402") || m.id.includes("403"))).toBe(false);
  });
});

describe("ESPN provider", () => {
  const league: League = {
    id: "eng.1",
    sportId: "soccer",
    name: "Premier League",
    shortName: "EPL",
    providerPath: "soccer/eng.1",
    accent: "#000",
    officialSourceName: "ESPN",
    officialSourceUrl: "https://espn.test",
    disputeWindowSecs: 3600,
    displayOrder: 1,
    isActive: true,
  };
  const now = new Date("2026-12-08T12:00:00Z");

  it("reads the team list and drops teams without an id or name", async () => {
    stubJson({
      sports: [{ leagues: [{ teams: [{ team: { id: "1", displayName: "Chelsea" } }, { team: { id: "2" } }, {}] }] }],
    });
    const teams = await newEspnProvider("https://espn.test", new FetchBudget(10)).teams(league, now);
    expect(teams.map((t) => t.name)).toEqual(["Chelsea"]);
  });

  it("refuses a body that isn't JSON of the expected shape", async () => {
    stubJson(["not", "a", "scoreboard"]);
    const provider = newEspnProvider("https://espn.test", new FetchBudget(10));
    await expect(provider.scoreboard(league, { from: now, to: now }, now)).rejects.toThrow(/unexpected body/);
  });
});
