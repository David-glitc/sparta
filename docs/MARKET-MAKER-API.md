# SPARTA Market Maker & Live Odds API

Base URL: `https://sparta.kierkegaard.space`

## Fee & Revenue Schedule

| Flow | Standard Fee | Registered Market Maker | Notes |
|---|---|---|---|
| **Buy / Sell Pool Volume** | `1.00%` (`100 bps`) | **`0.00%` (`0 bps`) Maker** | Funds protocol revenue, `0.1%` creator rewards & daily USDC rebates |
| **Creator Market Reward** | `0.10%` (`10 bps`) | `0.10%` (`10 bps`) | Paid weekly in USDC to the market creator |
| **Cumulative Daily Tips** | `1.00%` (`100 bps`) | `1.00%` (`100 bps`) | `99%` settles directly to the post author |
| **Daily USDC Rebates** | `10% – 25%` back | Eligible | Paid daily in USDC based on trading & tipping volume |

---

## 1. Register as a Zero-Fee Market Maker

`POST /api/mm/register`

```bash
curl -X POST https://sparta.kierkegaard.space/api/mm/register \
  -H "Content-Type: application/json" \
  -d '{
    "firmName": "Apex Sports Liquidity",
    "solanaPubkey": "YourSolanaWalletPubkeyHere",
    "contactEmail": "desk@apexliquidity.io",
    "sports": ["football", "basketball", "motorsport", "tennis"]
  }'
```

Returns an `apiKey` (`sparta_mm_...`) that unlocks **`0%` maker fees** when passed in the `x-sparta-mm-key` header.

---

## 2. Fetch Active Markets, Spreads & Pool Bias

`GET /api/mm/markets`

```bash
curl https://sparta.kierkegaard.space/api/mm/markets \
  -H "x-sparta-mm-key: sparta_mm_your_key"
```

Returns every active sports market with `yesMid`, `noMid`, `yesBestBid`, `yesBestAsk`, `spreadBps`, `volume24hUsd`, `liquidityUsd`, `resolutionRule`, `consensusBias`, and your active `feeSchedule`.

---

## 3. Fetch Live External Betting & Exchange Odds Consensus

`GET /api/odds`

Blends live implied probabilities from **Polymarket Gamma API** and **The Odds API** (Pinnacle, DraftKings, Bet365 when `ODDS_API_KEY` is configured) against SPARTA pool prices to surface `edgeBps` and directional bias.

---

## 4. Place / Quote Orders

`POST /api/orders`

Pass `Idempotency-Key` and `x-sparta-mm-key` headers with `{ marketId, side, outcome, type, limitPrice, amountUsd }`.
