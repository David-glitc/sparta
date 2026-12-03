# SPARTA — Remaining Items to Go Live (Mainnet)

Everything on UI, social feed, D1 persistence, charts, sport-native outcomes, live odds consensus, and Market Maker API is deployed on `https://sparta.kierkegaard.space`.

Below are the **exact remaining items** required to flip from simulation/devnet into real-money mainnet production:

## 1. External Production Keys (Env Vars in Cloudflare Workers)
- **`NEXT_PUBLIC_SOLANA_RPC_URL`**: Dedicated mainnet RPC (Helius or OrbitFlare) — public Solana RPC returns `403` from Cloudflare Workers egress IPs.
- **`NEXT_PUBLIC_PRIVY_APP_ID`** (+ `PRIVY_APP_SECRET`): Real embedded Solana wallets, X/Google social login, and gasless/fiat on-ramp.
- **`ODDS_API_KEY`** *(optional but recommended)*: Unlocks Pinnacle, DraftKings, FanDuel & Bet365 sharp book consensus inside `/api/odds` alongside Polymarket Gamma.

## 2. On-Chain Settlement & Treasury Wiring
- **Mainnet Anchor Program Deploy & Audit Check:** Deploy the SPARTA pool/settlement program to Solana Mainnet and update program IDs + USDC mint (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`).
- **Treasury & Fee-Router Multisig (Squads):** Point the `1.0%` buy/sell pool volume fee, `1.0%` cumulative daily tip fee, `0.1%` creator rewards, and daily USDC rebate pool to a Squads multisig.
- **Oracle / Automated Resolution Cron:** Wire official sports settlement feeds (Opta / ESPN / FIA / UFCStats / Chainlink CRE) to resolve markets automatically at full-time.

## 3. Security, Persistence & Compliance
- **Persist Market Maker Keys in D1:** Create `sparta_market_makers` table in `sparta-db` and enforce API-key validation + per-key rate limits on `/api/orders`.
- **Geo-Compliance & Terms:** Add jurisdiction geofencing check at Cloudflare edge + Terms of Service / Risk Disclosure modal on first deposit.
- **Copy Trading Merge (`@thrila`):** Review and merge Thrila's Copy Trading branch once ready.
