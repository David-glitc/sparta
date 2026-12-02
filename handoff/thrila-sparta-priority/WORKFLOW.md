---
id: sparta-thrila-priority-handoff
title: SPARTA — Super Sports Social App · Priority Handoff for Thrila's Agent
format: sitalk-workflow/v1
source: https://sitalk.kierkegaard.space/workflows
priority: P0
owner: "@thrila"
repo: David-glitc/sparta-solana
updated: 2026-12-02
---

# SPARTA — Priority Handoff (`sitalk.kierkegaard.space/workflows` Format)

## 01 · Result (What Already Works)

SPARTA is a Next.js 15 + TypeScript social sports prediction app on Solana with zero custom smart contracts deployed:

- **Landing Page (`/`)**: Bright ceramic Light/Dark UI (`Onest` font, rested borders, continuous squircles, animated monochrome silk texture), `$147B/mo` 2026 sports prediction viability section, SPARTA vs. Fantasy Football comparison, Top 5 Sports live season strip, full SEO (`robots.ts`, `sitemap.ts`, `manifest.ts`, dynamic 1200×630 `/opengraph-image` & `/twitter-image`), and AEO (`/llms.txt`).
- **X-Like Default App (`/app`)**: 3-column X-style feed (`For You`, `Hot Takes`, `Live Markets`) with embedded interactive markets, 1-click **USDC & SOL** orders, inline **USDC/SOL tipping**, **Hot Take → Turn into Market** conversion, reposts, followers, verified badges, private winnings indicator, animated 3-step Create Market flow, Market Detail drawer (interactive monochrome+accent price history chart + live order book), Match Centre drawer (live tactical pitch tracker + play-by-play commentary), and Top 5 live Season Browser drawer.
- **Solana Footprint**: `0` custom contracts. Default live sports venue is **World** (`prediCtPZCttYMvm2W3PtxmMxLmT1dtN7riU6Cxh6tM`); Creator Markets route to **PREDICT Spark pm-AMM** (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV` on Solana Devnet). Polymarket & Kalshi are registered as `Coming Soon`.
- **Database & Performance**: Cloudflare D1 REST layer (`src/lib/d1.ts`, `d1/schema.sql`), `next/dynamic` code splitting, streaming shimmer loading states (`loading.tsx`, `app/loading.tsx`), and `Cache-Control: public, s-maxage=15, stale-while-revalidate=60` on `/api/feed`.

---

## 02 · Decisions (Why This Approach)

1. **Zero custom Solana contracts**: Keeps audit/upgrade risk at zero and ship velocity high. World handles live sports liquidity + Chainlink CRE settlement; PREDICT Spark pm-AMM handles permissionless creator markets.
2. **X-like social feed as default surface**: Sports fans already live on X during matches. Embedding 1-click USDC/SOL markets and hot-take market creation directly inside the feed removes terminal friction.
3. **Cloudflare D1 + Edge-first reads**: Low-latency edge persistence for social posts, follows, tips, sports index, and creator attribution without managing a VPS.
4. **Consumer-only language**: No DeFi/dev jargon (`AMM`, `LVR`, `PDA`) anywhere in UI copy.

---

## 03 · Evidence (What Was Checked)

- `npm run build` exited `0` (`/` = `5.56 kB`, `/app` = `13.1 kB`, 13/13 routes clean).
- Verified live ESPN scoreboard ingestion (21 fixtures), Gaussian pm-AMM devnet executability (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`), `POST /api/orders` (exact 10 bps creator fee accrual), and `POST /api/tips`.
- High-fidelity assets rendered: `public/brand/sparta-logo-1024.png`, `public/brand/sparta-x-banner-1500x500.png`, 3× 1600×900 social banners in `public/banners/`, and 1080p 60fps Launch Video Studio at `public/sparta-launch-studio.html`.

---

## 04 · Priority Adaptation Tasks for Thrila's Agent (`P0`)

Execute these four workstreams in order on your end:

### P0-1 · Massive Sports Indexing, Listing & Display Data Structure
- Implement normalized D1 tables (see `references/sports-index-schema.sql`) for:
  - `sports` (Top 10 sports: Football, Basketball, Tennis, F1, UFC, Cricket, NFL, Baseball, Golf, Esports)
  - `leagues` & `seasons` (active/past seasons, standings, knockout brackets, banner metadata)
  - `teams` & `athletes` (3-color circular flag hexes `[c1, c2, c3]`, 3-letter club codes, full rosters, headshots)
  - `fixtures` (live, upcoming, past — scores, periods, clocks, venues, xG/box-score stats, play-by-play event logs)
  - `oracle_verifiers` (official competition source URL, Chainlink feed ID, dispute window, settlement status)
- Add scheduled cron/worker ingestion to keep fixtures, live scores, and season tables continuously synced into Cloudflare D1 with cursor-paginated `/api/sports/*` listing endpoints (`< 150ms` p95).

### P0-2 · Media Carousels, Image Uploads & GIF Posting
- Upgrade the X-like post composer (`src/components/SpartaApp.tsx`) and `/api/posts` to support:
  - Multi-image **Display Carousels** (up to 4 images per post, swipeable on mobile, smooth squircle gallery grid on desktop).
  - Direct **Image Upload** via Cloudflare R2 presigned URLs (`POST /api/media/presign`, max 10 MB, server-side MIME verification, automatic WebP/AVIF resizing).
  - **GIF Picker & Posting** (Tenor/GIPHY API search + instant inline looping GIF attachment on takes and replies).
  - Match-day visual stills attached to live match commentary logs inside `MatchCentreDrawer.tsx`.

### P0-3 · Live Sports News Engine
- Ingest breaking sports news (injuries, transfers, starting XIs, press conferences) into a `sports_news` D1 table and surface them:
  - Inside a dedicated **News** sub-tab & inline breaking-news cards in the X-like feed.
  - Auto-linked to matching fixtures and markets with a 1-click **"Turn Breaking News into a Market"** CTA.

### P0-4 · Production Privy Setup (`@privy-io/react-auth`)
- Install and wire `@privy-io/react-auth` in `src/app/layout.tsx` (client `Providers.tsx` wrapper) using `NEXT_PUBLIC_PRIVY_APP_ID`:
  - Enable **Google OAuth**, **Solana External Wallets (Phantom / Solflare / Backpack)**, and **Privy Embedded Solana Wallets** for 1-click USDC/SOL signing.
  - Keep **X Account Connect** behind a feature flag (`NEXT_PUBLIC_ENABLE_X_AUTH=false` → shows `Coming Soon` until X OAuth app credentials are approved).
  - Replace the local demo session in `src/components/AuthModal.tsx` with live `usePrivy()` + `useSolanaWallets()` hooks, keeping zero crypto jargon in UI copy.

---

## 05 · Adaptation Limits & Guardrails

- **Mobile-first & LCP target**: Maintain **2–3 digit ms LCP** (`< 300ms` cached edge HTML). Keep all drawers, carousels, and Privy modals dynamically imported (`next/dynamic`) so `/` stays under `15 kB` route JS.
- **No implicit state machines**: Use explicit discriminated unions / reducers for upload, order, and auth flows.
- **Privacy**: Keep user winnings and wallet balances private by default on public feed posts.
- **AEO**: Update `public/llms.txt` whenever new public sports/news endpoints are added.
