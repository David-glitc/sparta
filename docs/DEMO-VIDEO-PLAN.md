# SPARTA — Live 3-Minute Hackathon Demo Video Blueprint

**Target Hackathons:**
1. **Solana Perps & Prediction Markets** (Closes Dec 8, 2026 — `$50k` Main Track + `$1k` PREDICT Spark `pm-AMM` Bounty)
2. **Superteam × CoinGecko "Long Tail"** (Closes Dec 15, 2026 — `$100k+` Pool)

**Live Production URL:** `https://sparta.kierkegaard.space`

---

## Shot-by-Shot Storyboard (2:45 – 3:00 Total)

| Time | Scene / URL | On-Screen Action | Voiceover / Caption |
|---|---|---|---|
| **0:00–0:25** | `/` (Landing) & `/deck` | Scroll hero, show `$147B/mo` prediction market thesis, 3-engine architecture (Sports Intelligence, Market Engine, Social Reputation). | "Prediction markets crossed $147B/mo — 70% sports — yet fans are stuck in 9-month fantasy lockups or fake X screenshots. Meet SPARTA." |
| **0:25–0:55** | `/app` → Privy Auth → `OnboardingModal` → `DepositModal` | Sign in with Google/X via Privy → embedded Solana wallet provisioned → pick avatar & favorite teams/players → click **Claim 0.2 Devnet SOL + $1,000 Beta USDC** (`POST /api/devnet/faucet`). | "Web2-invisible Solana onboarding. Sign in with Google or X, get an embedded Solana wallet, and claim 0.2 Devnet SOL + $1,000 Beta USDC in one tap." |
| **0:55–1:30** | `/app` (Live Feed) → Click **Launch pm-AMM** | Show live ESPN breaking news + live Polymarket sports markets (`gamma-api.polymarket.com`) → click **Launch pm-AMM** on a live market to deploy a SPARTA Solana Devnet `pm-AMM` pool (`EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV`). | "Read live Polymarket sports markets and ESPN breaking news in one stream — and launch any market onto SPARTA's Gaussian pm-AMM in one click." |
| **1:30–2:15** | `/app/market/<id>` (Full-Width Match Centre) | Show **SPARTA Fair Forecast vs Market Midpoint vs Deviation**, live ESPN match stats & events, **Live Polymarket CLOB order book**, execute **Buy YES** and **Sell YES** shares, show Portfolio & `Data by CoinGecko API` live SOL/fan-token pricing. | "Full-width Match Centre with real-time sports stats, live CLOB depth, and instant buy/sell shares — with live Solana & sports fan-token pricing powered by CoinGecko API." |
| **2:15–2:35** | `/app/post/news-*` + Sports Perps (`Coming Soon`) | Open native ESPN news thread, post a D1 comment, show `World` / `Polymarket` / `pm-AMM` venues & `Sports Perps (Coming Soon)`. | "Every breaking headline is a native discussion thread tied directly to live markets, with verifiable Brier-score creator track records." |
| **2:35–2:55** | `GET/POST /api/mcp` (13-Tool Secure MCP) | Show live `curl` / agent call to `https://sparta.kierkegaard.space/api/mcp`: `get_market_full_context`, `get_sports_fan_tokens`, `prepare_limit_order` → `PENDING_APPROVAL` → `approve_limit_order`. | "Built for AI agents too: our 13-tool secure MCP server gives any Solana agent full market context, CoinGecko fan-token momentum, and 2-step user-approved limit orders." |

---

## Automated Capture Command

```bash
# 1. Install playwright if not already present: npx playwright install chromium
node scripts/record-live-demo.mjs
# Outputs raw 1280x720 clips into ./demo-clips/ ready for ffmpeg concat + voiceover
```
