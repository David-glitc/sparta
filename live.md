# SPARTA — Live Production Handoff (`live.md`)

**Last Updated:** 2026-12-04  
**Production URL:** `https://sparta.kierkegaard.space`  
**Git Branch / HEAD:** `main` (`2ee8752` — all prior `origin/*` feature branches merged)  
**Cloudflare Worker Version:** `740694b1-c97f-4127-9724-c73e421032fc`  
**D1 Database:** `sparta-db` (`21af545e-a52e-47a0-ad4b-f532e539752c`)  
**MCP Endpoint:** `https://sparta.kierkegaard.space/api/mcp` (`v1.1.0`, 12 tools)

---

## 1. Non-Negotiable Rules (Read `AGENTS.md` First)

Before touching any file, read `AGENTS.md` at the repo root. In particular:
1. **Do NOT overwrite our `AppShell.tsx` or `globals.css`**:
   - Desktop (`lg+`): Sticky collapsible sidebar (`244px` / `68px`).
   - Mobile (`<lg`): Floating dynamic islands at top + 3 floating glass orbs bottom-right. Never replace with a full-width top bar or bottom tab bar.
   - Crisp shadcn/Tailwind Light Mode (`#fafafa` canvas, `#ffffff` cards, `#e4e4e7` borders, `#09090b` ink, `#2563eb` cobalt accent), `Onest` font, `.tabular-nums` on numbers, `overscroll-behavior-y: none`.
2. **Zero Hardcoded Mock Data**:
   - No fake users (`@touchline`, `@xg_oracle`, `@alex_sports`, etc.), no fake wallets (`7xSP...9kR2`), no fake order books, no fake tape fills, no fake portfolio balances.
   - Unscoped `GET /api/orders` MUST return `[]` (strictly scoped to `?wallet=`, `?handle=`, or `?marketId=`).
3. **Icons & Typecheck & CPU Hygiene**:
   - Use `react-feather` strictly via `src/components/icons.tsx` (never import `lucide-react`).
   - Run `npx tsgo --noEmit` before building.
   - Check `pgrep -f "next build|opennextjs"` before running `npm run cf:build`; never run two builds concurrently.
   - Never print or commit `.env.local` or `cf.creds`. Always revoke ephemeral Cloudflare deploy tokens immediately.

---

## 2. What Is Already Live & Verified

- **Auth & Solana Mainnet RPC**:
  - Privy (`@privy-io/react-auth`, App ID `cmx7t625m00mf0glecnsk4dq2`) with Google, X, and embedded Solana wallets.
  - Post-Privy 3-step `OnboardingModal.tsx` (name/handle, custom/studio avatar, searchable teams & players index, deposit QR).
  - Alchemy Solana Mainnet RPC rotation (`src/lib/solana-rpc.ts`, `GET /api/solana`).
  - Scannable QR deposit modal (`src/components/DepositModal.tsx`).
- **Live Markets, Order Books & Feed**:
  - Live Polymarket sports markets via `gamma-api.polymarket.com` (`src/lib/polymarket-live.ts`, 18 active markets).
  - Real live CLOB order books via `clob.polymarket.com/book?token_id=...` rendered in `MarketDetailPageClient.tsx` (no synthetic/fake order book or fake tape).
  - Live ESPN breaking sports news (`src/lib/live-news.ts`) + native detail threads `/app/post/[id]` with D1 comments (`sparta_comments`) + live D1 user posts (`sparta_posts`).
- **Secure 12-Tool MCP Server (`/api/mcp`, `public/llms.txt`)**:
  - Prompt-injection sanitization (`src/lib/mcp-security.ts`, `trustBoundary: "external-data-only"`).
  - 2-step limit order flow (`prepare_limit_order` → `PENDING_APPROVAL` in D1 `sparta_order_intents` → `approve_limit_order`).
  - Agent user registration (`register_agent_user` → D1 `sparta_profiles`) and single-call full market context (`get_market_full_context`).
- **Hosted Submission Assets**:
  - Pitch Deck: `https://sparta.kierkegaard.space/deck`
  - PM-AMM Whitepaper: `https://sparta.kierkegaard.space/whitepaper`

---

## 3. Remaining Work for Thrila's Agent

### Priority 1: Client-Side Privy Transaction Signing (`signAndSendTransaction`)
- **Current state:** `POST /api/orders` checks live Solana Mainnet USDC balance and records orders in D1 `sparta_orders`. When `SOLANA_MAINNET_STRICT=1` is enabled (`src/lib/solana-verify.ts`), it requires a real on-chain `txSignature`.
- **Remaining:** Wire Privy's Solana `signAndSendTransaction` in `SpartaApp.tsx` (`executeOneClickOrder`) and `MarketDetailPageClient.tsx` (`handlePlaceOrder`) so that placing a live trade builds & signs an actual Solana USDC transfer / settlement transaction and passes `txSignature` to `POST /api/orders`.

### Priority 2: Scheduled Sports Index Ingestion (Cron Workaround)
- **Current state:** `[triggers] crons` in `wrangler.toml` is commented out because the Cloudflare account is on the Free plan (5-cron limit, `code: 10072`).
- **Remaining:** Add a lightweight GitHub Actions scheduled workflow (`.github/workflows/sports-ingest.yml`) running every 10 minutes to `POST https://sparta.kierkegaard.space/api/sports/ingest` with `Authorization: Bearer ${{ secrets.SPORTS_INGEST_SECRET }}` so D1 sports fixtures and standings stay continuously fresh.

### Priority 3: End-to-End Authenticated Browser QA (Mobile PWA + Desktop)
- **Remaining:** Test the full authenticated user journey on `https://sparta.kierkegaard.space/app`:
  1. Sign in via Privy (Google / X) and verify embedded Solana wallet creation.
  2. Complete 3-step `OnboardingModal` (upload/select PFP, pick teams & players from searchable index, verify QR code).
  3. Open `DepositModal` and confirm QR + live USDC/SOL balance refresh.
  4. Scroll mobile PWA feed rapidly up/down to confirm zero mid-scroll pull-to-refresh triggers.
  5. Open a live Polymarket market (`/app/market/pm-*`), inspect live CLOB bids/asks, and test order placement + Portfolio + Leaderboard updates.
  6. Open an ESPN news card (`/app/post/news-*`), post a D1 comment, and verify external source link.

### Priority 4: Leaderboard & Copy-Trading Edge Cases
- **Remaining:** Verify `Leaderboard` and `/api/copy` display clean empty states when D1 has 0 trades/leaders (never falling back to hardcoded mock traders) and accurately rank real D1 traders once trades are executed.

---

## 4. Hackathon Submission Blueprint (Due Tomorrow / This Week)

We are targeting **two Solana hackathons** with SPARTA:
1. **Solana Perps & Prediction Markets** (`https://hackathons.solana.com/hackathons/perps-and-prediction-markets#rules`) — **Closes Dec 8, 2026** ($50k Main Track + **$1,000 PREDICT Spark `pm-AMM` Bounty** + up to $25k Backable support).
2. **Long Tail: A CoinGecko API Hackathon on Solana** (`https://superteam.fun/earn/hackathon/long-tail`) — **Closes Dec 15, 2026** ($25k USDC + $84k CoinGecko API plans across 4 tracks / 20 winners).

### Critical Submission Requirements (Must Complete Before Submitting)
- [ ] **Make GitHub Repo Public (or prepare clean public submission repo)** — Both hackathons explicitly require a **Public GitHub repository**. Double-check `git log` / working tree so zero secrets (`.env.local`, `cf.creds`, API keys) ever exist in git history.
- [ ] **3-Minute Demo Video (YouTube / Loom / X)** — Show real Privy sign-in, onboarding, Deposit QR, live Polymarket CLOB + Solana `pm-AMM` creator market execution, native news threads, and MCP agent trading. (We already have `SPARTA-Promo-Recreated.mp4` + `SPARTA-Pitch-Deck.pdf` + `SPARTA-PM-AMM-Whitepaper.pdf`.)

### Architecture Updates for Hackathon #1: Perps & Prediction Markets (`pm-AMM` Bounty)
Judging emphasizes **real on-chain traction (biggest weight)**, **why `pm-AMM` beats CLOB/LMSR/CPMM**, and **core `pm-AMM` integration (not a side feature or mock)**:
1. **Core On-Chain `pm-AMM` Execution (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`)**:
   - Keep Polymarket Gamma + CLOB (`src/lib/polymarket-live.ts`) for live global price discovery & deep order books.
   - Make **SPARTA Creator Markets on `pm-AMM` (Solana)** equally prominent in `/app` ("Create Market" / Forge + `pm-AMM` pools) and wire **real Privy `signAndSendTransaction`** so trades & pool creation execute **on-chain on Solana** (and record verified `txSignature` in `sparta_orders`).
2. **Live `pm-AMM` Traction Dashboard / Endpoint**:
   - Surface real D1 + on-chain metrics (active wallets, trades, volume USD, creator fees earned) on `/app` or `/api/venues/health` so judges can verify real usage.
3. **"Why `pm-AMM`" Narrative (Already Proven in `/whitepaper`)**:
   - Gaussian `pm-AMM` solves thin liquidity on long-tail sports props/creator markets without needing market makers to babysit an order book, while dynamic $L(t)$ bounds LVR as full-time approaches.

### Architecture Updates for Hackathon #2: Superteam × CoinGecko "Long Tail"
Mandatory rules: **use CoinGecko API on Solana**, **never expose API keys** (instant DQ), and **display `"Data by CoinGecko API"`** on every screen showing CoinGecko data:
1. **Server-Side CoinGecko Route (`src/app/api/coingecko/route.ts`)**:
   - Store `COINGECKO_API_KEY` strictly in `.env.local` and Cloudflare Worker secrets (`wrangler secret put COINGECKO_API_KEY`). **Never** use `NEXT_PUBLIC_COINGECKO_*`.
   - Fetch:
     - **Live Solana & Tokenized/Long-Tail Collateral Prices** (`SOL`, `USDC`, `JUP`, `BONK`, `PYTH`, `WIF`) for accurate real-time USD portfolio valuation in `DepositModal`, `OwnerProfileClient`, and `MarketDetailPageClient` (replace static `SOL_PRICE_USD = 185` constant!).
     - **Sports Fan Tokens Long-Tail Feed** (`chiliz`, `fc-barcelona-fan-token`, `paris-saint-germain-fan-token`, `manchester-city-fan-token`, `arsenal-fan-token`, `ac-milan-fan-token`, `juventus-fan-token`) — correlate live football match odds & breaking news directly with each club's live fan-token price, 24h change, and 24h volume!
2. **Mandatory UI Attribution**:
   - Add a clean, subtle `"Data by CoinGecko API"` badge/caption on every component rendering CoinGecko prices or fan-token stats (Wallet/Deposit card, Market Detail SOL/USDC converter, and Club/Fan-Token strip).
3. **Expose CoinGecko Long-Tail Data in MCP (`/api/mcp`)**:
   - Add a 13th MCP tool `get_sports_fan_tokens` (sanitized via `mcp-security.ts`) so AI agents can trade sports outcomes alongside live fan-token momentum.

