import {
  AlertItem,
  CreatorAccrual,
  LedgerEntry,
  Market,
  OrderReceipt,
  OrderRequest,
  Position,
  SocialPost,
} from "./types";
import { computeVaultLaunch, quotePmAmmTrade, reservesFromPrice } from "./pm-amm-math";
import { PM_AMM_PROGRAM_ID, WORLD_PREDICT_PROGRAM_ID } from "./pm-amm-solana";

interface SpartaState {
  markets: Market[];
  orders: OrderReceipt[];
  idempotencyMap: Map<string, OrderReceipt>;
  positions: Position[];
  ledger: LedgerEntry[];
  accruals: CreatorAccrual[];
  posts: SocialPost[];
  alerts: AlertItem[];
}

function createInitialState(): SpartaState {
  const now = Date.now();
  const h = (hrs: number) => new Date(now + hrs * 3600_000).toISOString();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();

  const r1 = reservesFromPrice(0.63, 4200);
  const r2 = reservesFromPrice(0.41, 2600);
  const r3 = reservesFromPrice(0.58, 3100);

  const markets: Market[] = [
    {
      id: "mkt-pmamm-ars-qf",
      matchId: "match-ucl-ars-bay",
      venue: "pm-amm",
      chain: "solana",
      sport: "football",
      league: "UEFA Champions League",
      question: "Arsenal to advance to the quarter-final?",
      resolutionRule:
        "Resolves YES if Arsenal qualify for the UEFA Champions League Quarter-Final per UEFA.com official match report.",
      resolutionSource: "UEFA.com Official Competition Report",
      yesPrice: 0.63,
      noPrice: 0.37,
      priceChange24h: 0.11,
      volume24h: 84_200,
      totalVolume: 218_400,
      liquidity: 42_000,
      openInterest: 31_500,
      closeAt: h(2),
      createdAt: ago(180),
      status: "open",
      sparkline: [0.49, 0.51, 0.50, 0.55, 0.52, 0.48, 0.58, 0.61, 0.63],
      creatorHandle: "touchline",
      creatorTier: "Verified",
      creatorFeeBps: 10,
      takerFeeBps: 50,
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        marketId: 101,
        isDynamic: true,
        liquidityL: 4200,
        initialL: 5000,
        yesReserve: Number(r1.x.toFixed(2)),
        noReserve: Number(r1.y.toFixed(2)),
        collateralReserve: 42_000,
        feeBps: 50,
        phase: "trading",
      },
    },
    {
      id: "mkt-world-ars-bay-ft",
      matchId: "match-ucl-ars-bay",
      venue: "world",
      chain: "solana",
      sport: "football",
      league: "UEFA Champions League",
      question: "Arsenal to beat Bayern Munich in 90 minutes?",
      resolutionRule:
        "Resolves YES if Arsenal win in regular time (90' + stoppage). Settled automatically in CASH via Chainlink Data Streams + CRE.",
      resolutionSource: "World · Chainlink Data Streams (CRE)",
      yesPrice: 0.71,
      noPrice: 0.29,
      priceChange24h: 0.14,
      volume24h: 194_500,
      totalVolume: 482_000,
      liquidity: 128_000,
      openInterest: 92_400,
      closeAt: h(1),
      createdAt: ago(360),
      status: "open",
      sparkline: [0.54, 0.56, 0.62, 0.58, 0.51, 0.66, 0.69, 0.71],
      creatorHandle: "world.xyz",
      creatorTier: "Venue",
      creatorFeeBps: 0,
      takerFeeBps: 30,
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        collateralSymbol: "CASH",
        oracle: "Chainlink Data Streams + CRE",
        permissionlessSplitMerge: true,
      },
    },
    {
      id: "mkt-pmamm-saka-shots",
      matchId: "match-ucl-ars-bay",
      venue: "pm-amm",
      chain: "solana",
      sport: "football",
      league: "UEFA Champions League",
      question: "Bukayo Saka 2+ shots on target vs Bayern?",
      resolutionRule:
        "Resolves YES if Bukayo Saka records at least 2 official shots on target per Opta / UEFA match stats.",
      resolutionSource: "Opta / UEFA Official Match Stats",
      yesPrice: 0.41,
      noPrice: 0.59,
      priceChange24h: 0.08,
      volume24h: 19_800,
      totalVolume: 28_400,
      liquidity: 16_500,
      openInterest: 11_200,
      closeAt: h(1.5),
      createdAt: ago(95),
      status: "open",
      sparkline: [0.32, 0.34, 0.31, 0.35, 0.37, 0.39, 0.41],
      creatorHandle: "xg_oracle",
      creatorTier: "Partner",
      creatorFeeBps: 10,
      takerFeeBps: 50,
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        marketId: 102,
        isDynamic: true,
        liquidityL: 2600,
        initialL: 3000,
        yesReserve: Number(r2.x.toFixed(2)),
        noReserve: Number(r2.y.toFixed(2)),
        collateralReserve: 16_500,
        feeBps: 50,
        phase: "trading",
      },
    },
    {
      id: "mkt-world-che-liv-o35",
      matchId: "match-epl-che-liv",
      venue: "world",
      chain: "solana",
      sport: "football",
      league: "Premier League",
      question: "Chelsea vs Liverpool: Over 3.5 total goals?",
      resolutionRule:
        "Resolves YES if 4 or more goals are scored in regular time at Stamford Bridge. Automated Chainlink CRE settlement in CASH.",
      resolutionSource: "World · Chainlink Data Streams (CRE)",
      yesPrice: 0.56,
      noPrice: 0.44,
      priceChange24h: 0.09,
      volume24h: 112_300,
      totalVolume: 204_900,
      liquidity: 85_000,
      openInterest: 54_100,
      closeAt: h(1.2),
      createdAt: ago(140),
      status: "open",
      sparkline: [0.41, 0.44, 0.48, 0.52, 0.50, 0.55, 0.56],
      creatorHandle: "world.xyz",
      creatorTier: "Venue",
      creatorFeeBps: 0,
      takerFeeBps: 30,
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        collateralSymbol: "CASH",
        oracle: "Chainlink Data Streams + CRE",
        permissionlessSplitMerge: true,
      },
    },
    {
      id: "mkt-pmamm-vault-clasico",
      matchId: "match-laliga-rma-bar",
      venue: "pm-amm",
      chain: "solana",
      sport: "football",
      league: "La Liga",
      question: "Lamine Yamal to score or assist in El Clásico?",
      resolutionRule:
        "Resolves YES if Lamine Yamal records 1+ goal or official assist in Real Madrid vs Barcelona per LaLiga.com.",
      resolutionSource: "LaLiga.com Official Match Sheet",
      yesPrice: 0.54,
      noPrice: 0.46,
      priceChange24h: 0.04,
      volume24h: 4_850,
      totalVolume: 4_850,
      liquidity: 4_850,
      openInterest: 4_850,
      closeAt: h(6),
      createdAt: ago(35),
      status: "commit_vault",
      sparkline: [0.5, 0.51, 0.52, 0.53, 0.54],
      creatorHandle: "sol_pundit",
      creatorTier: "Verified",
      creatorFeeBps: 10,
      takerFeeBps: 50,
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        marketId: 103,
        isDynamic: true,
        liquidityL: 1800,
        initialL: 1800,
        yesReserve: 900,
        noReserve: 900,
        collateralReserve: 4_850,
        feeBps: 50,
        phase: "commit_vault",
        vaultYesCommit: 2620,
        vaultNoCommit: 2230,
        vaultCommitEndsAt: h(1.5),
        vaultMinTotal: 10,
      },
    },
    {
      id: "mkt-pmamm-bos-lal-tatum",
      matchId: "match-nba-lal-bos",
      venue: "pm-amm",
      chain: "solana",
      sport: "basketball",
      league: "NBA",
      question: "Jayson Tatum & Celtics to beat Lakers by 8+ points?",
      resolutionRule:
        "Resolves YES if Boston Celtics win by 8+ points including OT per NBA.com official box score.",
      resolutionSource: "NBA.com Official Box Score · Chainlink CRE",
      yesPrice: 0.58,
      noPrice: 0.42,
      priceChange24h: -0.05,
      volume24h: 34_600,
      totalVolume: 61_200,
      liquidity: 29_000,
      openInterest: 21_400,
      closeAt: h(5),
      createdAt: ago(220),
      status: "open",
      sparkline: [0.64, 0.63, 0.61, 0.60, 0.59, 0.57, 0.58],
      creatorHandle: "court_vision",
      creatorTier: "Verified",
      creatorFeeBps: 10,
      takerFeeBps: 50,
      pmAmm: {
        programId: PM_AMM_PROGRAM_ID.toBase58(),
        marketId: 104,
        isDynamic: false,
        liquidityL: 3100,
        initialL: 3100,
        yesReserve: Number(r3.x.toFixed(2)),
        noReserve: Number(r3.y.toFixed(2)),
        collateralReserve: 29_000,
        feeBps: 50,
        phase: "trading",
      },
    },
    {
      id: "mkt-world-tennis-alc-sin",
      venue: "world",
      chain: "solana",
      sport: "tennis",
      league: "ATP Tennis Open",
      question: "Carlos Alcaraz to beat Jannik Sinner in straight sets?",
      resolutionRule:
        "Resolves YES if Carlos Alcaraz wins 2-0 per ATPTour.com official umpire feed.",
      resolutionSource: "ATPTour.com Official · Chainlink CRE",
      yesPrice: 0.38,
      noPrice: 0.62,
      priceChange24h: 0.06,
      volume24h: 72_400,
      totalVolume: 145_000,
      liquidity: 64_000,
      openInterest: 41_200,
      closeAt: h(8),
      createdAt: ago(110),
      status: "open",
      sparkline: [0.31, 0.33, 0.34, 0.36, 0.38],
      creatorHandle: "world.xyz",
      creatorTier: "Venue",
      creatorFeeBps: 0,
      takerFeeBps: 30,
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        collateralSymbol: "CASH",
        oracle: "ATPTour.com · Chainlink CRE",
        permissionlessSplitMerge: true,
      },
    },
    {
      id: "mkt-world-f1-ver-ham",
      venue: "world",
      chain: "solana",
      sport: "motorsport",
      league: "Formula 1",
      question: "Lewis Hamilton (Ferrari) to finish on the Abu Dhabi podium?",
      resolutionRule:
        "Resolves YES if Lewis Hamilton classifies P1, P2, or P3 per FIA official race classification.",
      resolutionSource: "FIA.com Official Classification · Chainlink CRE",
      yesPrice: 0.47,
      noPrice: 0.53,
      priceChange24h: 0.05,
      volume24h: 89_100,
      totalVolume: 192_000,
      liquidity: 76_000,
      openInterest: 53_000,
      closeAt: h(36),
      createdAt: ago(190),
      status: "open",
      sparkline: [0.41, 0.43, 0.45, 0.46, 0.47],
      creatorHandle: "world.xyz",
      creatorTier: "Venue",
      creatorFeeBps: 0,
      takerFeeBps: 30,
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        collateralSymbol: "CASH",
        oracle: "FIA Timing · Chainlink CRE",
        permissionlessSplitMerge: true,
      },
    },
    {
      id: "mkt-world-ufc-top-vol",
      venue: "world",
      chain: "solana",
      sport: "esports",
      league: "UFC 323",
      question: "Ilia Topuria to win by KO/TKO vs Alexander Volkanovski?",
      resolutionRule:
        "Resolves YES if Ilia Topuria wins via KO or TKO per official UFCStats decision.",
      resolutionSource: "UFCStats.com Official · Chainlink CRE",
      yesPrice: 0.52,
      noPrice: 0.48,
      priceChange24h: 0.07,
      volume24h: 64_800,
      totalVolume: 118_500,
      liquidity: 52_000,
      openInterest: 38_400,
      closeAt: h(48),
      createdAt: ago(150),
      status: "open",
      sparkline: [0.44, 0.46, 0.49, 0.51, 0.52],
      creatorHandle: "world.xyz",
      creatorTier: "Venue",
      creatorFeeBps: 0,
      takerFeeBps: 30,
      world: {
        programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
        collateralSymbol: "CASH",
        oracle: "UFCStats · Chainlink CRE",
        permissionlessSplitMerge: true,
      },
    },
  ];

  const posts: SocialPost[] = [
    {
      id: "post-1",
      authorHandle: "touchline",
      authorName: "Marcus Vance",
      authorTier: "Verified",
      brierScore: 0.142,
      body: "Saka's 61' goal broke Bayern's press wide open. Arsenal are already at 1.94 xG — backing them to go through before the odds run away.",
      taggedMarketIds: ["mkt-pmamm-ars-qf", "mkt-world-ars-bay-ft"],
      positionBadge: {
        marketId: "mkt-pmamm-ars-qf",
        outcome: "yes",
        entryPrice: 0.52,
      },
      likes: 148,
      replies: 24,
      createdAt: ago(6),
    },
    {
      id: "post-hot-1",
      authorHandle: "chelsea_daily",
      authorName: "Kieran Brooks",
      authorTier: "Open",
      brierScore: 0.191,
      body: "Hot take: Cole Palmer scores a free kick in the second half AND Chelsea keep a clean sheet from here. Nobody is ready for this.",
      taggedMarketIds: [],
      likes: 87,
      replies: 41,
      createdAt: ago(11),
    },
    {
      id: "post-2",
      authorHandle: "sol_pundit",
      authorName: "Elena Rostova",
      authorTier: "Verified",
      brierScore: 0.168,
      body: "Just launched a community market for Lamine Yamal to score or assist in El Clásico. Crowd already backed $4.85k at 54¢ YES.",
      taggedMarketIds: ["mkt-pmamm-vault-clasico"],
      positionBadge: {
        marketId: "mkt-pmamm-vault-clasico",
        outcome: "yes",
        entryPrice: 0.54,
      },
      likes: 92,
      replies: 17,
      createdAt: ago(28),
    },
    {
      id: "post-3",
      authorHandle: "xg_oracle",
      authorName: "OptaQuant",
      authorTier: "Partner",
      brierScore: 0.119,
      body: "Chelsea vs Liverpool already at 1.93 combined xG in 38 minutes. World's Over 3.5 Goals line at 56¢ still looks mispriced.",
      taggedMarketIds: ["mkt-world-che-liv-o35"],
      positionBadge: {
        marketId: "mkt-world-che-liv-o35",
        outcome: "yes",
        entryPrice: 0.51,
      },
      likes: 203,
      replies: 31,
      createdAt: ago(14),
    },
  ];

  const accruals: CreatorAccrual[] = [
    {
      id: "acc-1",
      creatorHandle: "touchline",
      marketId: "mkt-pmamm-ars-qf",
      marketQuestion: "Arsenal to advance to the quarter-final?",
      takerVolumeUsd: 84_200,
      accruedUsd: 84.2,
      state: "vesting",
      vestAt: h(720),
      washRejectedUsd: 420,
    },
    {
      id: "acc-2",
      creatorHandle: "xg_oracle",
      marketId: "mkt-pmamm-saka-shots",
      marketQuestion: "Bukayo Saka 2+ shots on target vs Bayern?",
      takerVolumeUsd: 19_800,
      accruedUsd: 19.8,
      state: "vesting",
      vestAt: h(720),
      washRejectedUsd: 0,
    },
    {
      id: "acc-3",
      creatorHandle: "court_vision",
      marketId: "mkt-pmamm-bos-lal-tatum",
      marketQuestion: "Celtics to beat Lakers by 8+ points at TD Garden?",
      takerVolumeUsd: 34_600,
      accruedUsd: 34.6,
      state: "payable",
      vestAt: ago(60),
      washRejectedUsd: 180,
    },
  ];

  const alerts: AlertItem[] = [
    {
      id: "al-1",
      type: "goal",
      title: "GOAL · Arsenal 2–1 Bayern (61')",
      body: "Bukayo Saka scores. ARS to advance jumped +14.5¢ to 63¢ on pm-AMM.",
      marketId: "mkt-pmamm-ars-qf",
      matchId: "match-ucl-ars-bay",
      priority: "high",
      createdAt: ago(6),
      read: false,
    },
    {
      id: "al-2",
      type: "forge_live",
      title: "Commitment Vault Live · @sol_pundit",
      body: "Lamine Yamal G+A in El Clásico crossed $4,850 USDG committed (54¢ YES).",
      marketId: "mkt-pmamm-vault-clasico",
      priority: "normal",
      createdAt: ago(28),
      read: false,
    },
    {
      id: "al-3",
      type: "price_move",
      title: "World · Over 3.5 Goals +9¢",
      body: "Chelsea vs Liverpool Over 3.5 moved to 56¢ on World (CASH settlement).",
      marketId: "mkt-world-che-liv-o35",
      matchId: "match-epl-che-liv",
      priority: "normal",
      createdAt: ago(14),
      read: true,
    },
  ];

  const ledger: LedgerEntry[] = [
    {
      id: "led-1",
      timestamp: ago(180),
      account: "platform_fee_pool",
      debit: 84.2,
      credit: 0,
      refType: "creator_accrual",
      refId: "acc-1",
      memo: "10 bps creator fee accrual for @touchline on mkt-pmamm-ars-qf",
    },
    {
      id: "led-2",
      timestamp: ago(180),
      account: "creator_payable:touchline",
      debit: 0,
      credit: 84.2,
      refType: "creator_accrual",
      refId: "acc-1",
      memo: "Double-entry credit to @touchline vesting balance (30d cliff)",
    },
  ];

  return {
    markets,
    orders: [],
    idempotencyMap: new Map(),
    positions: [],
    ledger,
    accruals,
    posts,
    alerts,
  };
}

const globalForSparta = globalThis as unknown as { __spartaState?: SpartaState };

export function getSpartaState(): SpartaState {
  if (!globalForSparta.__spartaState) {
    globalForSparta.__spartaState = createInitialState();
  }
  return globalForSparta.__spartaState;
}

export function executeOrder(req: OrderRequest): OrderReceipt {
  const state = getSpartaState();
  const existing = state.idempotencyMap.get(req.idempotencyKey);
  if (existing) return existing;

  const market = state.markets.find((m) => m.id === req.marketId);
  if (!market) {
    throw new Error(`Market ${req.marketId} not found`);
  }
  if (market.venue === "polymarket" || market.venue === "kalshi") {
    throw new Error(`Venue ${market.venue} is coming soon.`);
  }
  if (req.amountUsd < 1 || req.amountUsd > 25_000) {
    throw new Error("Order size must be between $1.00 and $25,000.00 (Spec Section 03).");
  }

  let execPrice = req.outcome === "yes" ? market.yesPrice : market.noPrice;
  let shares = req.amountUsd / Math.max(execPrice, 0.01);
  let totalFeeUsd = (req.amountUsd * market.takerFeeBps) / 10_000;

  if (market.venue === "pm-amm" && market.pmAmm) {
    const q = quotePmAmmTrade({
      outcome: req.outcome,
      collateralIn: req.amountUsd,
      currentYesPrice: market.yesPrice,
      L: market.pmAmm.liquidityL,
      feeBps: market.takerFeeBps,
    });
    execPrice = Number(q.effectivePrice.toFixed(4));
    shares = Number(q.sharesOut.toFixed(3));
    totalFeeUsd = Number(q.feeUsd.toFixed(4));

    // Update live pool state
    market.yesPrice = Number(q.newYesPrice.toFixed(2));
    market.noPrice = Number((1 - market.yesPrice).toFixed(2));
    market.pmAmm.yesReserve = Number(q.newReserves.x.toFixed(2));
    market.pmAmm.noReserve = Number(q.newReserves.y.toFixed(2));
    market.pmAmm.collateralReserve = Number(
      (market.pmAmm.collateralReserve + req.amountUsd).toFixed(2)
    );
    market.sparkline = [...market.sparkline.slice(-8), market.yesPrice];
  } else {
    // World RFQ fill simulation / on-chain mirror
    const impact = Math.min(0.02, (req.amountUsd / Math.max(market.liquidity, 10_000)) * 0.12);
    const delta = req.outcome === "yes" ? impact : -impact;
    market.yesPrice = Number(Math.min(0.99, Math.max(0.01, market.yesPrice + delta)).toFixed(2));
    market.noPrice = Number((1 - market.yesPrice).toFixed(2));
    market.sparkline = [...market.sparkline.slice(-8), market.yesPrice];
    execPrice = req.outcome === "yes" ? market.yesPrice : market.noPrice;
    shares = Number(((req.amountUsd - totalFeeUsd) / Math.max(execPrice, 0.01)).toFixed(3));
  }

  market.volume24h = Number((market.volume24h + req.amountUsd).toFixed(2));
  market.totalVolume = Number((market.totalVolume + req.amountUsd).toFixed(2));
  market.openInterest = Number((market.openInterest + req.amountUsd * 0.7).toFixed(2));

  const creatorFeeUsd = Number(((req.amountUsd * market.creatorFeeBps) / 10_000).toFixed(4));
  const platformFeeUsd = Number(Math.max(totalFeeUsd - creatorFeeUsd, 0).toFixed(4));
  const orderId = `ord_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();

  const receipt: OrderReceipt = {
    orderId,
    idempotencyKey: req.idempotencyKey,
    marketId: market.id,
    venue: market.venue,
    side: req.side,
    outcome: req.outcome,
    status: "filled",
    shares,
    averagePrice: execPrice,
    notionalUsd: req.amountUsd,
    fees: {
      takerBps: market.takerFeeBps,
      totalUsd: Number(totalFeeUsd.toFixed(4)),
      creatorBps: market.creatorFeeBps,
      creatorUsd: creatorFeeUsd,
      platformUsd: platformFeeUsd,
    },
    creatorHandle: market.creatorHandle,
    mode: req.mode,
    txSignature: req.txSignature,
    createdAt: nowIso,
  };

  state.orders.unshift(receipt);
  state.idempotencyMap.set(req.idempotencyKey, receipt);

  // Update or create Position
  const existingPos = state.positions.find(
    (p) => p.marketId === market.id && p.outcome === req.outcome
  );
  const currentPrice = req.outcome === "yes" ? market.yesPrice : market.noPrice;
  if (existingPos) {
    const newShares = existingPos.shares + shares;
    const newCost = existingPos.costBasisUsd + req.amountUsd;
    existingPos.shares = Number(newShares.toFixed(3));
    existingPos.costBasisUsd = Number(newCost.toFixed(2));
    existingPos.avgEntryPrice = Number((newCost / newShares).toFixed(4));
    existingPos.currentPrice = currentPrice;
    existingPos.marketValueUsd = Number((newShares * currentPrice).toFixed(2));
    existingPos.unrealizedPnlUsd = Number(
      (existingPos.marketValueUsd - existingPos.costBasisUsd).toFixed(2)
    );
    existingPos.unrealizedPnlPct = Number(
      ((existingPos.unrealizedPnlUsd / Math.max(existingPos.costBasisUsd, 1)) * 100).toFixed(1)
    );
  } else {
    const mv = Number((shares * currentPrice).toFixed(2));
    const pnl = Number((mv - req.amountUsd).toFixed(2));
    state.positions.unshift({
      id: `pos_${Date.now().toString(36)}`,
      marketId: market.id,
      marketQuestion: market.question,
      venue: market.venue,
      outcome: req.outcome,
      shares,
      avgEntryPrice: execPrice,
      currentPrice,
      costBasisUsd: req.amountUsd,
      marketValueUsd: mv,
      unrealizedPnlUsd: pnl,
      unrealizedPnlPct: Number(((pnl / Math.max(req.amountUsd, 1)) * 100).toFixed(1)),
      openedAt: nowIso,
      mode: req.mode,
      txSignature: req.txSignature,
    });
  }

  // Double-entry ledger (Spec Section 11)
  state.ledger.unshift(
    {
      id: `led_${Date.now().toString(36)}_c`,
      timestamp: nowIso,
      account: `user_position:${market.id}`,
      debit: 0,
      credit: req.amountUsd,
      refType: "order_fill",
      refId: orderId,
      memo: `Filled ${shares} ${req.outcome.toUpperCase()} @ ${(execPrice * 100).toFixed(1)}¢ (${market.venue})`,
    },
    {
      id: `led_${Date.now().toString(36)}_d`,
      timestamp: nowIso,
      account: "user_collateral_usdg",
      debit: req.amountUsd,
      credit: 0,
      refType: "order_fill",
      refId: orderId,
      memo: `Collateral debited for ${orderId}`,
    }
  );

  // 10 bps Creator Accrual
  if (creatorFeeUsd > 0) {
    const acc = state.accruals.find((a) => a.marketId === market.id);
    if (acc) {
      acc.takerVolumeUsd = Number((acc.takerVolumeUsd + req.amountUsd).toFixed(2));
      acc.accruedUsd = Number((acc.accruedUsd + creatorFeeUsd).toFixed(4));
    } else {
      state.accruals.unshift({
        id: `acc_${Date.now().toString(36)}`,
        creatorHandle: market.creatorHandle,
        marketId: market.id,
        marketQuestion: market.question,
        takerVolumeUsd: req.amountUsd,
        accruedUsd: creatorFeeUsd,
        state: "vesting",
        vestAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        washRejectedUsd: 0,
      });
    }
    state.ledger.unshift(
      {
        id: `led_${Date.now().toString(36)}_cf1`,
        timestamp: nowIso,
        account: "platform_fee_pool",
        debit: creatorFeeUsd,
        credit: 0,
        refType: "creator_accrual",
        refId: orderId,
        memo: `10 bps creator carve-out -> @${market.creatorHandle}`,
      },
      {
        id: `led_${Date.now().toString(36)}_cf2`,
        timestamp: nowIso,
        account: `creator_payable:${market.creatorHandle}`,
        debit: 0,
        credit: creatorFeeUsd,
        refType: "creator_accrual",
        refId: orderId,
        memo: `Accrued 10 bps vesting payable on ${market.id}`,
      }
    );
  }

  // Emit Fill Alert
  state.alerts.unshift({
    id: `al_${Date.now().toString(36)}`,
    type: "fill",
    title: `Filled · ${req.outcome.toUpperCase()} @ ${(execPrice * 100).toFixed(1)}¢`,
    body: `${shares} shares on "${market.question}" via ${market.venue === "pm-amm" ? "PREDICT Spark pm-AMM" : "World"}.`,
    marketId: market.id,
    priority: "high",
    createdAt: nowIso,
    read: false,
  });

  return receipt;
}

export function forgeCreatorMarket(params: {
  question: string;
  league: string;
  sport: Market["sport"];
  matchId?: string;
  resolutionRule: string;
  resolutionSource: string;
  creatorHandle: string;
  launchMode: "commit_vault" | "direct_pool";
  isDynamic: boolean;
  initialYesPrice: number;
  seedCollateralUsd: number;
  commitDurationHours: number;
  vaultPda?: string;
  txSignature?: string;
}): Market {
  const state = getSpartaState();
  const nowIso = new Date().toISOString();
  const closeAt = new Date(Date.now() + 48 * 3600_000).toISOString();
  const id = `mkt-forge-${Date.now().toString(36)}`;
  const p = Math.min(Math.max(params.initialYesPrice, 0.05), 0.95);
  const L = Math.max(params.seedCollateralUsd * 0.9, 500);
  const res = reservesFromPrice(p, L);

  const isVault = params.launchMode === "commit_vault";
  const yesCommit = isVault ? Math.round(params.seedCollateralUsd * p) : undefined;
  const noCommit = isVault ? Math.round(params.seedCollateralUsd * (1 - p)) : undefined;

  const market: Market = {
    id,
    matchId: params.matchId,
    venue: "pm-amm",
    chain: "solana",
    sport: params.sport,
    league: params.league,
    question: params.question.trim(),
    resolutionRule: params.resolutionRule.trim(),
    resolutionSource: params.resolutionSource.trim(),
    yesPrice: Number(p.toFixed(2)),
    noPrice: Number((1 - p).toFixed(2)),
    priceChange24h: 0,
    volume24h: params.seedCollateralUsd,
    totalVolume: params.seedCollateralUsd,
    liquidity: params.seedCollateralUsd,
    openInterest: params.seedCollateralUsd,
    closeAt,
    createdAt: nowIso,
    status: isVault ? "commit_vault" : "open",
    sparkline: [Number(p.toFixed(2)), Number(p.toFixed(2))],
    creatorHandle: params.creatorHandle.replace(/^@/, "") || "spartan",
    creatorTier: "Verified",
    creatorFeeBps: 10,
    takerFeeBps: 50,
    pmAmm: {
      programId: PM_AMM_PROGRAM_ID.toBase58(),
      marketId: Math.floor(Date.now() / 1000) % 100_000,
      vaultPda: params.vaultPda,
      isDynamic: params.isDynamic,
      liquidityL: Math.round(L),
      initialL: Math.round(L),
      yesReserve: Number(res.x.toFixed(2)),
      noReserve: Number(res.y.toFixed(2)),
      collateralReserve: params.seedCollateralUsd,
      feeBps: 50,
      phase: isVault ? "commit_vault" : "trading",
      vaultYesCommit: yesCommit,
      vaultNoCommit: noCommit,
      vaultCommitEndsAt: isVault
        ? new Date(Date.now() + params.commitDurationHours * 3600_000).toISOString()
        : undefined,
      vaultMinTotal: 10,
      onChain: Boolean(params.txSignature),
    },
  };

  state.markets.unshift(market);

  state.alerts.unshift({
    id: `al_forge_${Date.now().toString(36)}`,
    type: "forge_live",
    title: isVault
      ? `Commitment Vault Forged · @${market.creatorHandle}`
      : `pm-AMM Market Forged · @${market.creatorHandle}`,
    body: `"${market.question}" is live on Solana pm-AMM (10 bps creator fee).`,
    marketId: market.id,
    priority: "normal",
    createdAt: nowIso,
    read: false,
  });

  return market;
}

export function commitToVault(
  marketId: string,
  outcome: "yes" | "no",
  amountUsd: number,
  launchNow: boolean = false
): Market {
  const state = getSpartaState();
  const market = state.markets.find((m) => m.id === marketId);
  if (!market || !market.pmAmm) throw new Error("pm-AMM vault not found");

  if (amountUsd > 0) {
    if (outcome === "yes") {
      market.pmAmm.vaultYesCommit = (market.pmAmm.vaultYesCommit ?? 0) + amountUsd;
    } else {
      market.pmAmm.vaultNoCommit = (market.pmAmm.vaultNoCommit ?? 0) + amountUsd;
    }
    const calc = computeVaultLaunch(
      market.pmAmm.vaultYesCommit ?? 0,
      market.pmAmm.vaultNoCommit ?? 0
    );
    market.yesPrice = Number(calc.initialYesPrice.toFixed(2));
    market.noPrice = Number(calc.initialNoPrice.toFixed(2));
    market.liquidity = (market.pmAmm.vaultYesCommit ?? 0) + (market.pmAmm.vaultNoCommit ?? 0);
    market.volume24h = market.liquidity;
    market.totalVolume = market.liquidity;
    market.pmAmm.collateralReserve = market.liquidity;
    market.pmAmm.liquidityL = Math.max(Math.round(calc.estimatedL), 400);
    market.sparkline = [...market.sparkline.slice(-8), market.yesPrice];
  }

  if (launchNow && market.status === "commit_vault") {
    market.status = "open";
    market.pmAmm.phase = "trading";
    const res = reservesFromPrice(market.yesPrice, market.pmAmm.liquidityL);
    market.pmAmm.yesReserve = Number(res.x.toFixed(2));
    market.pmAmm.noReserve = Number(res.y.toFixed(2));
    state.alerts.unshift({
      id: `al_launch_${Date.now().toString(36)}`,
      type: "vault_launch",
      title: "Commitment Vault Launched -> pm-AMM Live",
      body: `"${market.question}" launched at ${(market.yesPrice * 100).toFixed(0)}¢ fair odds with $${market.liquidity.toLocaleString()} USDG liquidity.`,
      marketId: market.id,
      priority: "high",
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  return market;
}

export function createSocialPost(params: {
  authorHandle: string;
  authorName: string;
  body: string;
  taggedMarketIds: string[];
}): SocialPost {
  const state = getSpartaState();
  const post: SocialPost = {
    id: `post_${Date.now().toString(36)}`,
    authorHandle: params.authorHandle.replace(/^@/, "") || "spartan",
    authorName: params.authorName || params.authorHandle,
    authorTier: "Verified",
    brierScore: 0.165,
    body: params.body.slice(0, 500),
    taggedMarketIds: params.taggedMarketIds.slice(0, 3),
    likes: 1,
    replies: 0,
    createdAt: new Date().toISOString(),
  };
  state.posts.unshift(post);
  return post;
}
