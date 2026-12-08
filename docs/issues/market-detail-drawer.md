# Market detail drawer shows invented prices, events and odds

`src/components/MarketDetailDrawer.tsx` is the side panel that opens when you tap a market in the
feed (`SpartaApp.tsx`). It has four parts. Three of them show numbers that are not real.

## What it does today

### 1. Price chart: invented

The chart does not use any recorded prices. It builds 18 points like this:

- It starts from `market.sparkline`. If that has fewer than 4 values, it uses the fixed list
  `[0.48, 0.52, 0.55, yesPrice]`.
- It adds a sine wave (`Math.sin(i * 1.1) * 0.018`) to every point, so the line wiggles even when
  the price never moved.
- The last point is set to the current price.
- Time labels ("3h ago", "12m ago") are made up from the point's position, not from a timestamp.
- Points 6 and 12 always carry the events "Large order filled" and "Sharp move · Live goal / play",
  with a marker dot. No order or goal happened.
- The 15M / 1H / 24H / ALL buttons only change the size of the sine wave. They do not load a
  different time range.

For Polymarket markets, `market.sparkline` is five copies of the current price
(`polymarket-live.ts`), so every Polymarket chart is the fixed list or a flat line plus the wave.

### 2. Order book: always empty, but shows numbers

The drawer calls `getVenueAdapter(market.venue).getOrderBook(market)`. Both adapters return
`emptyOrderBook` (`src/lib/venues.ts`), so there are never any bids or asks. The header still says
"Spread 0.0¢ · Depth $0.0k", which reads as a real, very tight market.

A real book already exists: `fetchLiveOrderBookForMarket()` in `src/lib/polymarket-live.ts` reads
`https://clob.polymarket.com/book` for markets with a `clobTokenId`. Only the MCP route uses it.

### 3. "SPARTA Outcome Rating": invented

`computeOutcomeSignal()` (`src/lib/outcome-model.ts`) has hard-coded "historical priors" for nine
market ids that no live market has (`mkt-pmamm-ars-qf`, `mkt-world-f1-ver-ham`, ...). For every
other market it returns `yesPrice + momentum + 0.03`, which always leans YES, and says
"Historical sample: 40 comparable fixtures". No fixtures are looked at. The card then tells the
user which side has an "edge". That is advice to bet, based on nothing.

### 4. Resolution source and rule: real

These come from the market itself and are fine.

## Why it matters

AGENTS.md says no mock data. On a betting screen, a made-up chart, a fake "Large order filled"
and a fake edge can push someone to place a real order.

## Fix

- Add `GET /api/markets/[id]?range=1h|1d|1w|max`. It returns the Polymarket CLOB price history
  (`/prices-history`) and the live order book for markets that have a `clobTokenId`.
- The drawer draws only those points, with labels from their timestamps, and no event markers.
  The range buttons load that range.
- When a market has no history source (pm-AMM, world), the drawer says so and shows the current
  price.
- The order book shows "No live order book" when there isn't one, not "Spread 0.0¢".
- Remove the Outcome Rating card from the drawer.

## Not in this fix (same problem elsewhere)

- `MarketDetailPageClient.tsx` has the same fixed fallback series (`[0.44, 0.48, 0.51, 0.55, yesPrice]`).
- `computeOutcomeSignal()` is also used by `MarketDetailPageClient`, `PostDetailClient`,
  `SpartaApp` and `SportsAnalyticsCard`.
- `src/lib/store.ts` still seeds demo markets with made-up sparklines and `creatorHandle: "touchline"`.
