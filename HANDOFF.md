# SPARTA — Engineering Handoff & Submission Implementation Spec (`HANDOFF.md`)

**Date:** 2026-12-05  
**Target:** Hackathon Submissions (**Today** — Solana Perps & Prediction Markets + PREDICT Spark `pm-AMM` Bounty; and Superteam × CoinGecko Long-Tail)  
**Live Production:** `https://sparta.kierkegaard.space` (Worker `740694b1-c97f-4127-9724-c73e421032fc`, HEAD `c17dc0e`)  
**D1 Database:** `sparta-db` (`21af545e-a52e-47a0-ad4b-f532e539752c`)  
**MCP Server:** `https://sparta.kierkegaard.space/api/mcp` (`v1.1.0`, 12 tools)

> **Non-Negotiable Rules (`AGENTS.md`):**
> - Preserve OUR `AppShell.tsx` (desktop sticky collapsible sidebar; mobile floating dynamic islands + 3 bottom-right glass orbs), `Onest` font, `.tabular-nums`, crisp light mode (`#fafafa`/`#ffffff`/`#e4e4e7`), and `overscroll-behavior-y: none`.
> - **Zero hardcoded mock data:** No fake users, fake wallets (`7xSP...9kR2`), fake order books, or fake tape fills.
> - Use `react-feather` strictly via `src/components/icons.tsx` (never import `lucide-react`).
> - Typecheck with `npx tsgo --noEmit` (not `tsc`), check `pgrep -f "next build|opennextjs"` before running **one** `npm run cf:build` at a time, and immediately revoke any ephemeral Cloudflare deploy token.

---

## Priority 1 (P0): Succinct `World` Market Labels + Full Buy & Sell Shares Execution

### 1.1 Empirical World.xyz API Finding (Verified 2026-12-05)
We tested both World proxy endpoints directly:
- `GET https://markets-api-proxy.world-xyz.workers.dev/api/v1/markets` → **HTTP 403** (`access-control-allow-origin: https://world.xyz`, `access-control-allow-headers: Content-Type, Authorization, x-turnstile-token`).
- `GET/POST https://aggregator-api-proxy.world-xyz.workers.dev/order` → **HTTP 404**.

**Architectural Consequence:** World's public worker proxy is Turnstile + Origin-locked to `world.xyz`. Do **not** block the app on unauthenticated fetches to `markets-api-proxy.world-xyz.workers.dev`. Instead:
- Keep **Polymarket Gamma + CLOB (`src/lib/polymarket-live.ts`)** as the live unauthenticated market & orderbook feed.
- Implement the canonical **`PredictionVenue`** interface (`src/lib/venues.ts`) with separate adapters for `World` (on-chain `prediCtPZCttYMvm2W3PtxmMxLmT1dtN7riU6Cxh6tM` / `World` labeled markets), `Polymarket`, `pm-AMM` (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`), and `Kalshi` (`coming_soon`).

### 1.2 Fix Venue Labeling Across the UI (Succinctly `World`)
- **`src/lib/venues.ts` (`L36`)**: Change `name: "World (world.xyz)"` → `name: "World"` (matching `shortName: "World"`).
- **`src/components/BrandIcons.tsx` (`L46`)**: Change `alt="World.xyz"` → `alt="World"`.
- **`src/components/SpartaApp.tsx`**:
  - `L1389-1396`: Currently renders `<WorldIcon /> World` for `venue === "world"` and `<Flame /> Creator` for everything else (including `polymarket`). Update to render succinct venue pills: `World`, `Polymarket`, `pm-AMM`, or `Creator`.
  - `L2082`: Change `"World.xyz & pm-AMM markets"` → `"World, Polymarket & pm-AMM markets"`.
  - `L2452-2484` ("Sports Venues" widget): Change `"World.xyz"` (`L2461`) → `"World"` (`LIVE`), and change `"Polymarket"` (`L2472`) from `"Soon"` to `"LIVE"` (since Polymarket Gamma + CLOB is live). Keep `"Kalshi"` as `"Soon"`.
- **`src/components/MarketDetailPageClient.tsx`**:
  - `L309-312` (Breadcrumb): Render the actual `market.venue` badge (`World`, `Polymarket`, or `pm-AMM`) instead of hardcoding `<WorldIcon /> Live Liquidity`.
  - `L1005-1012` ("Routed via" row in `TradeTicketCard`): Highlight the active venue for `market.venue` with its succinct text label (`World`, `Polymarket`, `pm-AMM`) instead of 3 unlabeled icons.

### 1.3 Fix Full Buy & Sell Shares (D1 Schema + Server + Client)
**Current Bugs Found in Audit:**
1. `sparta_orders` (`d1/schema.sql`, `src/server/social/dao/orders.ts`) has **no `side`, `order_type`, `limit_price`, `mode`, or `tx_signature` columns**.
2. `executeOrder` (`src/lib/store.ts:L387-556`) ignores `req.side === "sell"` and `req.type === "limit"`, always running a buy-style calculation and returning `status: "filled"`.
3. `SpartaApp.tsx` (`userPositions`, `L489-532`) sums all rows from `GET /api/orders?wallet=...` additively (`existing.shares + o.shares`), so **selling/cashing out reappears on page reload**.
4. `MarketDetailPageClient.tsx` (`handlePlaceOrder`, `L219-291`) only checks `usdcBalance` on `buy` and **does not verify share ownership before allowing `sell`**.

**Exact Fix Steps:**
1. **D1 Migration (`d1/orders-side-tx.sql`)**:
   ```sql
   ALTER TABLE sparta_orders ADD COLUMN side TEXT NOT NULL DEFAULT 'buy';
   ALTER TABLE sparta_orders ADD COLUMN order_type TEXT NOT NULL DEFAULT 'market';
   ALTER TABLE sparta_orders ADD COLUMN limit_price REAL;
   ALTER TABLE sparta_orders ADD COLUMN mode TEXT NOT NULL DEFAULT 'solana-devnet';
   ALTER TABLE sparta_orders ADD COLUMN tx_signature TEXT;
   ```
   Run via Cloudflare D1 REST API (`sparta-db`) and update `src/server/social/dao/orders.ts` + `src/lib/d1.ts`.
2. **Update `executeOrder` (`src/lib/store.ts`)**:
   - Handle `req.side === "sell"`: calculate `proceedsUsd = shares * execPrice - fees`, decrement market OI/reserves cleanly, and return `side: "sell"` in `OrderReceipt`.
   - Handle `req.type === "limit"` when `req.limitPrice` is set: price using `req.limitPrice` (and only fill if marketable, or persist as open limit order if resting).
3. **Update `GET /api/orders` (`src/app/api/orders/route.ts`) & `userPositions` (`src/components/SpartaApp.tsx`)**:
   - Return `side`, `orderType`, `limitPrice`, `txSignature` in `GET /api/orders`.
   - In `userPositions` aggregation: add shares when `side === "buy"` and **subtract shares** when `side === "sell"`; omit positions with `shares <= 0.001`.
4. **Enforce Share Ownership on Sell (`src/components/MarketDetailPageClient.tsx`)**:
   - Fetch user's current position for `market.id` from `/api/orders?wallet=...` on load.
   - When `tradeSide === "sell"`, check `heldShares >= requestedShares`; if insufficient, show a clear inline error and disable submit.
   - Update `usdcBalance` and `heldShares` immediately after a successful buy/sell.
5. **Privy `signAndSendTransaction` Execution**:
   - Wire Privy's Solana `signAndSendTransaction` in `SpartaApp.tsx` (`executeOneClickOrder`, `handleCashOutPosition`) and `MarketDetailPageClient.tsx` (`handlePlaceOrder`) so live trades sign an on-chain Solana transaction (USDC transfer / `pm-AMM` swap / World settlement) and pass `txSignature` to `POST /api/orders` (verified by `verifySolanaTxSignature` in `src/lib/solana-verify.ts`).
> **Status: COMPLETE** (2026-12-05) — P0 Buy & Sell Shares fully implemented and typechecked (`tsgo --noEmit` exit 0).
> - `d1/schema.sql` updated with `side`, `order_type`, `limit_price`, `mode`, `tx_signature` columns; migration at `d1/orders-side-tx.sql`.
> - `executeOrder` handles `sell` (decrements OI) and `limit` pricing; returns `side`/`mode`/`txSignature`.
> - `GET /api/orders` returns `side`, `orderType`, `limitPrice`, `mode`, `txSignature`.
> - `userPositions` replays oldest→newest, subtracts on sell, filters `shares <= 0.001`.
> - Sell enforces held-shares ownership; `heldShares` + `usdcBalance` update immediately post-fill.
> - Venue pills succinct (`World`, `Polymarket`, `pm-AMM`) across `venues.ts`, `BrandIcons`, `SpartaApp`, `MarketDetailPageClient`.
> - **NEW** `src/lib/solana-tx.ts`: builds signable `Transaction` per venue (`buy_outcome_tokens` ix for pm-AMM; USDC SPL transfer for World via `NEXT_PUBLIC_WORLD_SETTLEMENT_RECIPIENT`; no-op transfer for others) and signs via Privy `signAndSendTransaction`, returning base58 `txSignature`.
> - Privy signing wired into `handlePlaceOrder`, `executeOneClickOrder`, `handleCashOutPosition`; `txSignature` passed to `POST /api/orders`.
> - Sports feed expanded (Serie A, Bundesliga, Ligue 1, ATP, F1, UFC) + ESPN stats parsing; `matchMarketToFixture` helper; full-width Match Centre section added.

---

## Priority 2 (P1): Robust Sports Data & Full-Width Detailed Match Page (Not Sidebar!)

**Current Bugs Found in Audit:**
1. `src/lib/sports-feed.ts` only fetches 4 ESPN scoreboards (`eng.1`, `uefa.champions`, `esp.1`, `nba`) and **never populates `MatchStats`** (`possession`, `shots`, `shotsOnTarget`, `xG`) for live ESPN matches (`mapEspnEvent` omits `stats`, even though `src/server/sports/espn.ts:L48-49` already knows how to parse ESPN `statistics` and `linescores`).
2. `src/app/app/market/[id]/page.tsx` only attaches `match` via `market.matchId`. Live Polymarket markets (`src/lib/polymarket-live.ts`) never set `matchId`, so `match` is `undefined` on all Polymarket market pages!
3. `src/components/MarketDetailPageClient.tsx` hides match details inside a 4-tab switcher (`book` | `match` | `flow` | `rules`) inside an 8-col/4-col sidebar layout, and renders hardcoded fallback stats (`54`/`46`, `2.14`/`1.18`, `7`/`3`) if `stats` fields are missing.

**Exact Fix Steps:**
1. **Expand `src/lib/sports-feed.ts`**:
   - Add more live ESPN leagues (`ita.1` Serie A, `ger.1` Bundesliga, `fra.1` Ligue 1, `atp`/`wta` Tennis, `f1` Motorsport, `ufc` MMA) with graceful timeouts.
   - Parse real ESPN `competitor.statistics` (possession, total shots, shots on target, corners, fouls) and `linescores` (quarter/half/set scores) into `Match.stats` and `Match.events` (including `ev.detail` and event type). **Remove all hardcoded fallback stat numbers** (`54`/`46`, `2.14`/`1.18`, `7`/`3`).
2. **Match Polymarket Markets to Live Fixtures (`src/lib/polymarket-live.ts` + `src/app/app/market/[id]/page.tsx`)**:
   - Add a `matchMarketToFixture(question, matches)` helper that matches team/player names from Polymarket `question` against `matches` (and D1 `sportsService().fixtures`) so `match` is populated whenever a live fixture exists.
3. **Upgrade `MarketDetailPageClient.tsx` to a Full-Width Detailed Match Centre (No Sidebar-Buried Match Info!)**:
   - Render a **full-width Match Centre header & intelligence section** directly in the main page flow (not tucked in a tab or sidebar):
     - **Match Header**: Teams/athletes, league badge, venue, kickoff/live clock, live score + period/quarter/set breakdown.
     - **Probability Comparison Panel**: `SPARTA Fair Forecast` vs `Market Midpoint` vs `Executable Buy / Sell` vs `Deviation (bps)` (clearly labeled so model forecast is never confused with executable quote).
     - **Live Match Intelligence Grid** (full-width): Live stats bars (possession, total shots, shots on target, xG — only shown when real data exists), full play-by-play timeline (`minute`, `type`, `headline`, `detail`, `impactBps`), and related breaking ESPN news.
     - **Order Book (`Live Polymarket CLOB`) + Recent SPARTA Fills** side-by-side below.
     - **Creator Opinions & Community Discussion**: Embedded creator predictions (with Brier score badge) and D1 comments (`sparta_comments`) right on the match/market page.
   - Keep the **Buy / Sell Trade Ticket** clean and accessible (sticky right column on `lg+` desktop, bottom sheet/card on mobile) without crowding out the full-width match intelligence!

---

## Priority 3 (P2): Canonical 3-Engine Architecture & Sporting Perpetuals ("Coming Soon")

Align code & UI cleanly with the canonical architecture:
1. **Three Independent Engines** (clean module boundaries):
   - **Sports Intelligence Engine** (`src/lib/outcome-model.ts` / `src/lib/sports-feed.ts`): Outputs standardized `ProbabilityForecast` (`eventId`, `marketId`, `outcomes`, `modelVersion`, `generatedAt`, `dataAsOf`, `dataQuality`, `contributingFactors`). Never sets executable AMM quotes.
   - **Market Engine & Venue Abstraction** (`src/lib/venues.ts` + `src/lib/pm-amm.ts` + `src/lib/polymarket-live.ts`): Implements `PredictionVenue` (`getMarkets`, `getMarket`, `getQuote`, `buildTransaction`, `getPositions`, `getResolution`) and exposes independent price fields (`modelProbability`, `ammMidPrice`, `executableBuyPrice`, `executableSellPrice`, `externalConsensus`, `priceDeviation`).
   - **Social Reputation Engine** (`src/server/social/`): Separates **predictions** (`creator_prediction` / timestamped immutable forecast) from **trades** (`sparta_orders`), and computes `Brier Score`, `Log Loss`, `Realized ROI`, and `Max Drawdown` with minimum sample thresholds.
2. **Two Instruments**:
   - **Instrument A — Event Contracts (LIVE):** Binary & multi-outcome (1X2) sports markets on World / Polymarket / `pm-AMM`.
   - **Instrument B — Sporting Perpetuals (COMING SOON):** Add a clean `"Sports Perps"` badge/preview card (e.g., `ARSENAL_MATCH_STRENGTH_PERP`, `I_t = 100 × P_t`) explicitly labeled **`Coming Soon`** with zero fake trading/leverage execution.

---

## Priority 4 (P3): Today's Hackathon Submission Checklist
### A. Solana Perps & Prediction Markets (Closes Dec 8 — `$50k` Main + `$1k` `pm-AMM` Bounty)
- [x] **Core `pm-AMM` + `World` Execution:** Live Privy `signAndSendTransaction` wired into `handlePlaceOrder`, `executeOneClickOrder`, `handleCashOutPosition`; `txSignature` verified on-chain via `verifySolanaTxSignature` and recorded in `sparta_orders`. Real D1 + on-chain traction metrics surfaced in `/api/venues/health` (`traction`: totalTrades, uniqueWallets, volumeUsd, creatorFeesUsd).
- [ ] **Make GitHub Repo Public:** Audit `git log` / working tree to confirm `.env.local` and `cf.creds` were never committed, then switch `David-glitc/sparta` to Public (required by both hackathons).
- [ ] **Record Full 3-Minute Demo Video:**
  1. **0:00–0:30**: Problem ($147B/mo prediction markets, 70% sports, vs 9-month fantasy lockups & fake X screenshots) + Landing (`/`) + Deck (`/deck`).
  2. **0:30–1:15**: Real Privy Google/X Sign-In → 3-step Onboarding (PFP + Searchable Teams/Players) → Deposit QR + live Mainnet USDC balance.
  3. **1:15–2:15**: Full-width Detailed Match Centre (`/app/market/*`) — live ESPN stats/events, Sparta Forecast vs Market Quote, Live Polymarket CLOB order book, **Buy & Sell shares** execution, Portfolio & Leaderboard update.
  4. **2:15–2:45**: Native News Thread (`/app/post/news-*`) with D1 comments + Creator `pm-AMM` Forge + `"Sports Perps (Coming Soon)"`.
  5. **2:45–3:00**: Live 12-tool Secure MCP (`/api/mcp`) demo (`get_market_full_context`, `prepare_limit_order` → `PENDING_APPROVAL` → `approve_limit_order`).

### B. Superteam × CoinGecko "Long Tail" (Closes Dec 15 — `$100k+` Pool)
- [x] **Server-Side CoinGecko Route (`src/app/api/coingecko/route.ts`)**: `COINGECKO_API_KEY` strictly server-side (`.env.local` + `wrangler secret put COINGECKO_API_KEY`); never exposes `NEXT_PUBLIC_COINGECKO_*`. Live collateral prices (SOL, USDC, JUP, BONK, PYTH, WIF) + Sports Fan Tokens (CHZ, BAR, PSG, CITY, ACM, JUV) with `include_24h_change`/`include_24h_vol`. Returns `"Data by CoinGecko API"` attribution.
- [ ] **Long-Tail Data:** Replace static `SOL_PRICE_USD = 185` constant with live CoinGecko pricing in `DepositModal`, `OwnerProfileClient`, `MarketDetailPageClient`.
- [ ] **Mandatory Attribution:** Display `"Data by CoinGecko API"` badge on every UI surface rendering CoinGecko data.
- [ ] **MCP 13th tool:** `get_sports_fan_tokens` in `/api/mcp` (sanitized via `mcp-security.ts`).

### P1: Scheduled Sports Index Ingestion (Cron Workaround)
- [x] **GitHub Actions `.github/workflows/sports-ingest.yml`**: Runs every 10 minutes (`cron: "*/10 * * * *"`) + `workflow_dispatch`, POSTs to `https://sparta.kierkegaard.space/api/sports/ingest` with `Authorization: Bearer ${{ secrets.SPORTS_INGEST_SECRET }}`. Keeps D1 sports fixtures/standings fresh despite Cloudflare Free plan 5-cron limit.

### P3: Leaderboard & Copy-Trading Edge Cases
- [x] **Verified clean empty states:** `LeaderboardView` shows "No live trades or takes recorded yet" with zero mock fallback when D1 has 0 trades/leaders; `/api/copy` returns real D1 data only.

### C. Final Build, Deploy & Smoke Check Commands
```bash
npx tsgo --noEmit
pgrep -f "next build|opennextjs" || npm run cf:build
# Deploy using ephemeral token from /Users/user/Documents/dev/cf.creds, then revoke immediately
# Smoke test: /, /app, /app/profile, /app/market/<id>, /api/feed, /api/orders, /api/mcp
```
