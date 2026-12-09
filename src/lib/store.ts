import {
  type AlertItem,
  type CreatorAccrual,
  type LedgerEntry,
  type Market,
  type OrderReceipt,
  type OrderRequest,
  type Position,
  type SocialPost,
} from "./types";
import { computeVaultLaunch, quotePmAmmTrade, reservesFromPrice } from "./pm-amm-math";
import { PM_AMM_PROGRAM_ID } from "./pm-amm-solana";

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
  // Zero hardcoded mock markets, posts, accruals, alerts, or ledger entries —
  // all markets, social posts, orders, and positions come strictly from D1 & live venues.
  const markets: Market[] = [];
  const posts: SocialPost[] = [];
  const accruals: CreatorAccrual[] = [];
  const alerts: AlertItem[] = [];
  const ledger: LedgerEntry[] = [];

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

export function executeOrder(req: OrderRequest, overrideMarket?: Market): OrderReceipt {
  const state = getSpartaState();
  const existing = state.idempotencyMap.get(req.idempotencyKey);
  if (existing) return existing;

  const market = overrideMarket ?? state.markets.find((m) => m.id === req.marketId);
  if (!market) {
    throw new Error(`Market ${req.marketId} not found`);
  }
  if (market.venue === "kalshi") {
    throw new Error(`Venue ${market.venue} is coming soon.`);
  }
  if (req.amountUsd < 1 || req.amountUsd > 25_000) {
    throw new Error("Order size must be between $1.00 and $25,000.00 (Spec Section 03).");
  }

  const side: "buy" | "sell" = req.side === "sell" ? "sell" : "buy";
  const limitPrice =
    req.type === "limit" && typeof req.limitPrice === "number" && req.limitPrice > 0 && req.limitPrice < 1
      ? req.limitPrice
      : undefined;
  const isLimit = limitPrice !== undefined;

  let execPrice = limitPrice !== undefined
    ? Number(limitPrice.toFixed(2))
    : req.outcome === "yes"
      ? market.yesPrice
      : market.noPrice;
  let shares = req.amountUsd / Math.max(execPrice, 0.01);
  let totalFeeUsd = (req.amountUsd * market.takerFeeBps) / 10_000;

  if (side === "sell") {
    const impact = Math.min(0.02, (req.amountUsd / Math.max(market.liquidity, 10_000)) * 0.12);
    const delta = req.outcome === "yes" ? -impact : impact;
    if (!isLimit) {
      market.yesPrice = Number(Math.min(0.99, Math.max(0.01, market.yesPrice + delta)).toFixed(2));
      market.noPrice = Number((1 - market.yesPrice).toFixed(2));
      market.sparkline = [...market.sparkline.slice(-8), market.yesPrice];
      execPrice = req.outcome === "yes" ? market.yesPrice : market.noPrice;
    }
    shares = Number((req.amountUsd / Math.max(execPrice, 0.01)).toFixed(3));
  } else if (market.venue === "pm-amm" && market.pmAmm && !isLimit) {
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
    if (!isLimit) {
      const impact = Math.min(0.02, (req.amountUsd / Math.max(market.liquidity, 10_000)) * 0.12);
      const delta = req.outcome === "yes" ? impact : -impact;
      market.yesPrice = Number(Math.min(0.99, Math.max(0.01, market.yesPrice + delta)).toFixed(2));
      market.noPrice = Number((1 - market.yesPrice).toFixed(2));
      market.sparkline = [...market.sparkline.slice(-8), market.yesPrice];
      execPrice = req.outcome === "yes" ? market.yesPrice : market.noPrice;
    }
    shares = Number(((req.amountUsd - totalFeeUsd) / Math.max(execPrice, 0.01)).toFixed(3));
  }

  market.volume24h = Number((market.volume24h + req.amountUsd).toFixed(2));
  market.totalVolume = Number((market.totalVolume + req.amountUsd).toFixed(2));
  market.openInterest = Number(
    Math.max(0, market.openInterest + (side === "sell" ? -req.amountUsd * 0.7 : req.amountUsd * 0.7)).toFixed(2)
  );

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

  state.idempotencyMap.set(req.idempotencyKey, receipt);
  // Note: Never accumulate cross-user orders or positions into global in-memory state.
  // Per-user orders and positions are persisted in D1 (sparta_orders) scoped by wallet_address.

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
