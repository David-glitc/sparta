# SPARTA Solana — Agent Engineering Rules & Architecture Guide

This document defines permanent architectural invariants, UI/UX rules, data integrity standards, and deployment hygiene for `sparta-solana` (deployed to Cloudflare Workers via OpenNext + D1).

---

## 1. Visual & UX Design Invariants

- **Typography**: `Onest` (`--font-onest`) is the primary UI typeface across all pages. Use `.tabular-nums` for all prices, probabilities, scores, balances, and timestamps.
- **Default Theme**: Crisp shadcn/Tailwind Light Mode (`--bg: #fafafa`, `--surface: #ffffff`, `--border: #e4e4e7`, `--ink: #09090b`, `--accent: #2563eb`). Dark mode (`.dark`) is toggled via `applyTheme()`.
- **AppShell Navigation Layout**:
  - **Desktop (`lg+`)**: Sticky collapsible left sidebar (`244px` expanded / `68px` collapsed) that never unmounts across `/app`, `/app/market/*`, `/app/post/*`, and `/app/profile`.
  - **Mobile (`<lg`)**: True full-screen PWA layout with **Floating Dynamic Islands** at top (logo pill left, utility pill right) and **3 Floating Glass Orbs** anchored bottom-right (Feed glass orb, Create cobalt CTA orb, Expandable nav menu glass orb). Never replace this with a generic full-width top bar or bottom tab bar.
- **Mobile PWA Scroll Hygiene**:
  - `html, body` MUST keep `overscroll-behavior-y: none;` in `src/app/globals.css` to prevent iOS/Android PWA pull-to-refresh from firing mid-scroll.
  - Never wrap page-level feed streams in nested `overflow-y-auto` / `min-h-[100dvh]` containers. `PullToRefresh` must check `window.scrollY <= 1` before activating.

---

## 2. Live Data Integrity (Zero Mock Soup)

- **Zero Hardcoded Mock Social Posts or Mock Users**:
  - `src/lib/store.ts` MUST initialize `posts: []`, `accruals: []`, `alerts: []`, `ledger: []`, `positions: []`, and `orders: []`.
  - Never seed fake social accounts (`@touchline`, `@xg_oracle`, `@courtside_maya`, `@grid_intel`, `@alex_sports`) or fake wallets (`7xSP...9kR2`).
- **Real Feed Sources Only** (`src/lib/live-feed-builder.ts`):
  - Real persisted user posts from Cloudflare D1 (`sparta_posts` via `fetchPostsFromD1()`).
  - Live breaking sports news from ESPN public feeds (`fetchLiveSportsNews()` in `src/lib/live-news.ts`), formatted as verified `newsCard` items with live headlines, images, external ESPN links, and attached live markets.
  - Live fixtures from ESPN (`fetchLiveSportsMatches()`) and D1 sports index (`/api/sports/fixtures`).
  - Real orders & positions read from D1 (`sparta_orders`).
- **Searchable Sports Index**:
  - `/api/sports/teams` and `/api/sports/athletes` query the D1 sports index first and fall back to `src/lib/sports-directory-fallback.ts` so team/player search is always instant and never returns an empty broken state.

---

## 3. Authentication, Onboarding & Honest Execution

- **Privy Authentication (`@privy-io/react-auth`)**:
  - Privy is the sole source of truth for user identity and embedded/connected Solana wallets.
  - Never fabricate mock wallets or fake handles for signed-out visitors.
- **Post-Privy Onboarding (`src/components/OnboardingModal.tsx`)**:
  - Triggers **only after real Privy sign-in** (`authenticated && privyUser`) for first-time users (neither `sparta_onboarded_<privyId>` in `localStorage` nor saved bio/clubs in `/api/profile`).
  - 3 steps: (1) Display Name, Handle & Studio/Custom 256×256 JPEG Avatar, (2) Sports + Searchable Teams & Players Index, (3) Embedded Solana Mainnet Wallet QR + Copy (with skip option). Persists to D1 via `POST /api/profile` and `POST /api/onboarding`.
- **Scannable Deposit QR (`src/components/DepositModal.tsx`)**:
  - Generates a crisp local QR code via `qrcode` (`QRCode.toDataURL`) right above the copyable Solana Mainnet USDC/SOL deposit address.
- **Honest Live Order Execution**:
  - Both `SpartaApp.tsx` (`executeOneClickOrder`) and `MarketDetailPageClient.tsx` (`handlePlaceOrder`) MUST verify:
    1. User is authenticated with Privy (else call `login()`).
    2. Live Mainnet USDC balance (`>= stakeUsd`) before executing a buy order; otherwise show a clear insufficient-balance notice and open `DepositModal` immediately. Never pretend a silent mock fill succeeded.
- **Solana RPC**:
  - Use Alchemy RPC rotation via `src/lib/solana-rpc.ts` (`/api/solana`) for live Mainnet USDC/SOL balances and recent signatures.

---

## 4. Verification, Build & Deployment Hygiene

- **Fast Typechecking**:
  - Always run `npx tsgo --noEmit` (via `@typescript/native-preview`) and resolve all errors to exit code `0` before building.
- **Single-Build CPU Hygiene**:
  - Check `pgrep -f "next build|opennextjs"` before building. Run **only one** `npm run cf:build` at a time to avoid CPU saturation or lock contention.
- **Secrets & Git Safety**:
  - NEVER commit `.env`, `.env.local`, `cf.creds`, or any API keys/tokens to git. Never print secret values in terminal output or logs.
- **Cloudflare Deployment & Ephemeral Token Protocol**:
  - Mint a short-lived scoped Cloudflare API token from `API_MANAGEMENT` in `/Users/user/Documents/dev/cf.creds`.
  - Deploy with `CLOUDFLARE_API_TOKEN=<ephemeral> npx wrangler deploy`.
  - **Immediately revoke** the ephemeral token via `DELETE /client/v4/user/tokens/<id>` and verify `success: true`.
- **Post-Deploy Live Smoke Verification**:
  - Verify `HTTP 200` across: `/`, `/app`, `/app/profile`, `/api/feed`, `/api/news`, `/api/solana`, `/api/orders`, `/api/sports/teams`, `/api/sports/athletes`.
