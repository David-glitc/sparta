# SPARTA

A social sports prediction market. Users read a live sports feed (scores, news, posts), and every
match or take can carry a YES/NO market they trade in one click with USDC on Solana.

Live at https://sparta.kierkegaard.space. Engineering rules for contributors are in
[AGENTS.md](AGENTS.md); read them before changing UI, data or deploys.

## Shape of the application

```
browser ──► Next.js 15 app (React 19, App Router)
              │   pages: /  /app  /app/market/[id]  /app/post/[id]  /app/profile  /u/[handle]
              │   API:   src/app/api/**/route.ts
              ▼
        Cloudflare Worker (OpenNext)  ── custom-worker.ts adds the sports-ingest cron
              │
              ├── D1 database "sparta-db"   posts, profiles, orders, copy trading, sports index
              ├── ESPN public feeds          fixtures, scores, news
              ├── Polymarket Gamma + CLOB    live markets, price history, order books
              ├── Solana (Alchemy RPC)       USDC/SOL balances, transactions
              │     └── pm-AMM Anchor program (IDL in src/idl/pm_amm.json)
              └── Privy                      sign-in and embedded Solana wallets
```

| Folder | What is in it |
| --- | --- |
| `src/app/` | Pages, layouts, OG images and API routes. `app/app/` is the signed-in app. |
| `src/app/api/` | One folder per resource: `feed`, `orders`, `posts`, `profile`, `markets/[id]`, `sports/*`, `copy/*`, `mcp` (AI-agent tools), `mm/*` (market makers), `solana`, and others. |
| `src/components/` | React components. `AppShell.tsx` is the layout (sidebar on desktop, floating islands and orbs on mobile). `SpartaApp.tsx` is the main feed and trading screen. Icons come only from `icons.tsx`. |
| `src/lib/` | Shared client and server code: market and feed builders (`live-feed-builder.ts`, `polymarket-live.ts`, `live-news.ts`), Solana helpers (`solana-rpc.ts`, `pm-amm-*.ts`), types (`types.ts`, `api-responses.ts`) and JSON guards (`json-guards.ts`). |
| `src/server/` | Server-only layers for copy trading, feed, social and sports: model, service, repository and DAO, over D1 (`db.ts`). |
| `src/types/` | Global type declarations. `strict-json.d.ts` makes `res.json()` and `JSON.parse` return `unknown`, so every response is checked before use. |
| `d1/` | SQL for the D1 database: `schema.sql` plus migration files. |
| `scripts/` | Devnet setup, market launch and demo-recording scripts. |
| `docs/` | Go-live checklist, MCP server and market-maker API docs, and issue write-ups. |
| `public/` | Static files, including the service worker `sw.js`. |

## Run it locally

You need Node.js 22.

```sh
npm install
npm run dev
```

Open http://localhost:3000. The landing page is `/`; the app is `/app`.

In `npm run dev` there is no D1 database, so routes that read or write D1 (posts, profiles, orders,
streaks) return their empty or fallback answers. The live parts still work: ESPN fixtures and news,
and Polymarket markets, charts and order books.

### Environment

Put these in `.env.local`. Never commit that file. The app starts without them, with those
features turned off.

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_PRIVY_APP_ID`, `PRIVY_APP_SECRET` | Sign-in and embedded wallets |
| `SOLANA_RPC_PRIMARY`, `SOLANA_RPC_FALLBACK`, `NEXT_PUBLIC_SOLANA_RPC_URL` | Mainnet balances and transactions |
| `SOLANA_DEVNET_RPC`, `NEXT_PUBLIC_SOLANA_DEVNET_RPC_URL`, `NEXT_PUBLIC_SPARTA_DEVNET_USDC_MINT`, `NEXT_PUBLIC_SPARTA_DEVNET_TREASURY` | Devnet trading and faucet |
| `NEXT_PUBLIC_MAINNET_STRICT` | When `true`, `/api/orders` accepts only orders with a verified Solana transaction signature |
| `COINGECKO_API_KEY` | SOL and token prices (`/api/coingecko` answers 503 without it) |
| `ODDS_API_KEY` | Bookmaker odds next to market prices |
| `SPORTS_PROVIDER_BASE_URL`, `SPORTS_INGEST_SECRET` | Sports index ingestion |
| `NEXT_PUBLIC_SITE_URL` | Absolute links in OG images and the sitemap |

### Run with a local D1 database

To use the database locally, create it with Wrangler, then run the Worker build:

```sh
npx wrangler d1 execute sparta-db --local --file=d1/schema.sql
for f in copy-trading devnet-beta mcp-auth-keys mcp-order-intents oracle-streaks-notifs sports-index; do
  npx wrangler d1 execute sparta-db --local --file=d1/$f.sql
done
npm run cf:build
npx opennextjs-cloudflare preview
```

`d1/orders-side.sql` and `d1/orders-side-tx.sql` are only for databases made before those columns
were in `schema.sql`; a new database doesn't need them. The local database lives in `.wrangler/`,
which git ignores.

## Check before you commit

```sh
npm run check   # tsgo --noEmit, then ESLint with typescript-eslint strict-type-checked
npm test        # Vitest: unit and route tests, no network or D1 needed
npm run build   # production Next.js build
```

All three must pass. Run only one build at a time. Tests live next to the code they cover as
`*.test.ts`; `npm run test:watch` reruns them on save.

`npm run cf:build` leaves a `.open-next/` folder. Delete it before `npm run check`: `custom-worker.ts`
imports the generated worker, and its bundle makes `Buffer` type as `any`, so lint fails.

## How CoinGecko API is used

SPARTA integrates the CoinGecko API server-side via `GET /api/coingecko` (`src/app/api/coingecko/route.ts`), keeping `COINGECKO_API_KEY` strictly on the server (`.env.local` locally and Cloudflare Workers secrets in production) with 60-second in-memory Stale-While-Revalidate (SWR) caching and `@tanstack/react-query` client hydration (`useCoinGeckoPulseQuery` in `src/lib/queries.ts`):

- **Live Solana & Collateral Pricing (`/simple/price`)**: Streams real-time USD prices, 24h percentage change, 24h volume, and market cap for `SOL`, `USDC`, `JUP`, `BONK`, `PYTH`, and `WIF` to price SOL-denominated prediction tickets accurately.
- **Sports Fan Tokens (`/simple/price`)**: Tracks live prices and 24h momentum for major club and ecosystem fan tokens (`PSG`, `BAR`, `CHZ`, `CITY`, `ACM`, `INTER`, `JUV`, `AFC`) right alongside live match markets in `CoinGeckoPulseCard.tsx`.
- **Solana Onchain DEX Trending Pools (`/onchain/networks/solana/trending_pools`)**: Surfaces live trending Solana DEX pairs with 24h volume, 24h price change, and direct pool links in the `Solana Market Pulse` rail card.
- Every UI surface displaying CoinGecko data renders explicit clickable **`Data by CoinGecko API`** attribution linking to https://www.coingecko.com/en/api.

## How Solana is used

- **Embedded & External Solana Wallets**: Privy (`@privy-io/react-auth` + `@privy-io/react-auth/solana`) provisions embedded Solana wallets on login and supports external Solana wallets without fabricating mock addresses.
- **On-Chain pm-AMM & Trade Signing**: Users sign real Solana transactions (`src/lib/solana-tx.ts`, Anchor IDL in `src/idl/pm_amm.json`) for 1-click YES/NO trades and permissionless pm-AMM market creation, with transaction signatures verified and recorded alongside orders in D1.
- **Live Balances & Deposit QR**: `GET /api/solana` (`src/lib/solana-rpc.ts`) queries live Solana Mainnet/Devnet USDC and SOL balances via Alchemy RPC rotation (`useSolanaWalletQuery`), and `DepositModal.tsx` generates a scannable local QR code for instant Solana wallet funding.

## Built from Dec 1, 2026 onwards

This project (`sparta-solana`) was architected, implemented, and upgraded from Dec 1, 2026 onwards for the Superteam × CoinGecko Long-Tail Track 1 (*Trading & Financial Markets with CoinGecko Data*), featuring zero synthetic/hardcoded market data, real recorded price history charts, live Polymarket CLOB order books, `@tanstack/react-query` data fetching, and live CoinGecko Spot + Solana Onchain DEX integration.

## Deploy

```sh
npm run cf:build
npx wrangler deploy
```

Deploys use a short-lived, scoped Cloudflare API token that is revoked right after. AGENTS.md
section 4 has the full steps and the list of URLs to smoke-test after a deploy.
