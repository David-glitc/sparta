import { describe, expect, it, vi } from "vitest";
import { fetchPriceHistory } from "@/lib/polymarket-live";
import type { Market } from "@/lib/types";

// Only the fields fetchPriceHistory reads matter; the rest of Market is irrelevant here.
const market = { id: "pm-1", clobTokenId: "123" } as Market;

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn((_url: string) => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("fetchPriceHistory", () => {
  it("asks the CLOB for the market's token over the requested range", async () => {
    const fetchMock = stubFetch(Response.json({ history: [] }));
    await fetchPriceHistory(market, "1w");
    const url = fetchMock.mock.calls.at(0)?.at(0) ?? "";
    expect(url).toContain("clob.polymarket.com/prices-history");
    expect(url).toContain("market=123");
    expect(url).toContain("interval=1w");
  });

  it("returns the recorded points", async () => {
    stubFetch(Response.json({ history: [{ t: 1, p: 0.4 }, { t: 2, p: 0.45 }] }));
    expect(await fetchPriceHistory(market, "1d")).toEqual([{ t: 1, p: 0.4 }, { t: 2, p: 0.45 }]);
  });

  it("drops rows that aren't a timestamp and a price between 0 and 1", async () => {
    stubFetch(
      Response.json({ history: [{ t: 1, p: 0.4 }, { t: "2", p: 0.5 }, { t: 3, p: 1.7 }, null, { t: 4 }] }),
    );
    expect(await fetchPriceHistory(market, "1d")).toEqual([{ t: 1, p: 0.4 }]);
  });

  it("returns [] when the CLOB answers with an error or an unexpected body", async () => {
    stubFetch(new Response("down", { status: 503 }));
    expect(await fetchPriceHistory(market, "1d")).toEqual([]);
    stubFetch(Response.json({ history: "nope" }));
    expect(await fetchPriceHistory(market, "1d")).toEqual([]);
  });

  it("returns [] when the request fails", async () => {
    stubFetch(new Error("network down"));
    expect(await fetchPriceHistory(market, "1d")).toEqual([]);
  });

  it("doesn't call the CLOB for a market with no token", async () => {
    const fetchMock = stubFetch(Response.json({ history: [] }));
    expect(await fetchPriceHistory({ id: "pmamm-1" } as Market, "1d")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
