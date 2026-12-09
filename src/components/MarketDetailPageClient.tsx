"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePrivy } from "@privy-io/react-auth";
import {
  useWallets as useSolanaWallets,
  useSignAndSendTransaction,
} from "@privy-io/react-auth/solana";
import { currentHandle } from "@/lib/session";
import Link from "next/link";
import { Activity, ArrowLeft, BarChart2 as BarChart3, CheckCircle as CheckCircle2, Clock, Info, Shield as ShieldCheck, Star as Sparkles, Zap } from "@/components/icons";
import { type Market, type Match, type OrderBook } from "@/lib/types";
import { PublicKey } from "@solana/web3.js";
import {
  SOLANA_CHAIN,
  b58Encode,
  buildTradeTransaction,
  serializeUnsignedTx,
} from "@/lib/solana-tx";
import { PolymarketIcon, SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";
import { DepositModal } from "./DepositModal";
import { computeOutcomeSignal } from "@/lib/outcome-model";
import type { PriceHistoryRange } from "@/lib/polymarket-live";
import { useCoinGeckoPulseQuery, useMarketDetailsQuery } from "@/lib/queries";
import { formatMatchScoreBadge } from "@/lib/sports-format";
import { playClickSound, playFillSound } from "@/lib/sound";
import { ownApiBody } from "@/lib/json-guards";
import { areaUnder, smoothPath } from "@/lib/chart-path";
import type {
  FaucetResponse,
  LaunchResponse,
  OrderFillResponse,
  OrdersResponse,
  WalletResponse,
} from "@/lib/api-responses";

interface TapeEvent {
  id: string;
  type: "FILL" | "BID" | "ASK";
  outcome: "yes" | "no";
  priceCents: number;
  sizeUsd: number;
  token: "USDC" | "SOL";
  ago: string;
}

const SOL_PRICE_FALLBACK = 185;

const TIMEFRAME_TO_RANGE: Record<"1H" | "6H" | "24H" | "ALL", PriceHistoryRange> = {
  "1H": "1h",
  "6H": "6h",
  "24H": "1d",
  ALL: "max",
};

function formatHistoryTimestamp(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatAgo(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return `${Math.floor(diffSec / 86400)}d`;
}

function formatCountdown(closeAtIso: string, nowMs: number): string {
  const target = new Date(closeAtIso).getTime();
  const diff = target - nowMs;
  if (Number.isNaN(target) || diff <= 0) return "Resolving soon";
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function matchesMarketId(orderMarketId: string, targetMarketId: string): boolean {
  if (orderMarketId === targetMarketId) return true;
  if (orderMarketId.startsWith("pmamm-")) {
    const suffix = orderMarketId.match(/([a-z0-9]{2,6})$/i)?.[1]?.toLowerCase();
    if (suffix && targetMarketId.endsWith(`-${suffix}`)) return true;
  }
  return false;
}

export function MarketDetailPageClient({
  market: initialMarket,
  match,
  orderBook,
}: {
  market: Market;
  match?: Match;
  orderBook: OrderBook;
}) {
  const { authenticated: privyAuthenticated, user: privyUser, login: privyLogin } = usePrivy();
  const { wallets: privyWallets } = useSolanaWallets();
  const solanaTx = useSignAndSendTransaction();
  const [market, setMarket] = useState<Market>(initialMarket);
  const coinGeckoPulse = useCoinGeckoPulseQuery();
  const solPriceUsd =
    coinGeckoPulse.data?.collateral?.solana?.usd ?? SOL_PRICE_FALLBACK;
  const [usdcBalance, setUsdcBalance] = useState<number>(0);
  const [heldShares, setHeldShares] = useState<{ yes: number; no: number }>({ yes: 0, no: 0 });
  const [depositOpen, setDepositOpen] = useState(false);
  const solAcc =
    privyUser?.linkedAccounts.find(
      (a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana"
    ) || privyUser?.linkedAccounts.find((a) => a.type === "wallet");
  const walletAddress =
    (solAcc && "address" in solAcc ? solAcc.address : undefined) || privyUser?.wallet?.address;

  const refreshHeldShares = useCallback(async () => {
    if (!privyAuthenticated || !walletAddress) {
      setHeldShares({ yes: 0, no: 0 });
      return;
    }
    try {
      const r = await fetch(`/api/orders?wallet=${encodeURIComponent(walletAddress)}`, {
        cache: "no-store",
      });
      if (!r.ok) return;
      const d = ownApiBody<OrdersResponse>(await r.json());
      if (!d.ok || !Array.isArray(d.orders)) return;
      let yes = 0;
      let no = 0;
      for (const o of d.orders) {
        if (!matchesMarketId(o.marketId, market.id)) continue;
        const delta = o.side === "sell" ? -(o.shares || 0) : o.shares || 0;
        if (o.outcome === "no") no += delta;
        else yes += delta;
      }
      setHeldShares({
        yes: Math.max(0, Number(yes.toFixed(3))),
        no: Math.max(0, Number(no.toFixed(3))),
      });
    } catch {
      // ignore transient network errors
    }
  }, [privyAuthenticated, walletAddress, market.id]);

  useEffect(() => {
    if (!privyAuthenticated || !walletAddress) {
      setUsdcBalance(0);
      setHeldShares({ yes: 0, no: 0 });
      return;
    }
    Promise.all([
      fetch(`/api/solana?address=${encodeURIComponent(walletAddress)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`/api/devnet/faucet?wallet=${encodeURIComponent(walletAddress)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([solJson, faucetJson]) => {
        const solData = ownApiBody<WalletResponse>(solJson);
        const faucetData = ownApiBody<FaucetResponse>(faucetJson);
        const mainnetUsdc = solData.ok && solData.wallet ? solData.wallet.usdcBalance || 0 : 0;
        const betaUsdc = faucetData.ok && faucetData.claimed ? Number(faucetData.betaUsdcBalance) || 0 : 0;
        setUsdcBalance(Number((mainnetUsdc + betaUsdc).toFixed(2)));
      })
      .catch(() => {});

    void refreshHeldShares();
  }, [privyAuthenticated, walletAddress, refreshHeldShares]);
  const [timeframe, setTimeframe] = useState<"1H" | "6H" | "24H" | "ALL">("6H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tradeSide, setTradeSide] = useState<"buy" | "sell">("buy");
  const [outcome, setOutcome] = useState<"yes" | "no">("yes");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [limitCents, setLimitCents] = useState<number>(Math.round(initialMarket.yesPrice * 100));
  const [payToken, setPayToken] = useState<"USDC" | "SOL">("USDC");
  const [stakeUsd, setStakeUsd] = useState<number>(25);
  const [sellShares, setSellShares] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [tape, setTape] = useState<TapeEvent[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/orders?marketId=${encodeURIComponent(initialMarket.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const d = ownApiBody<OrdersResponse>(json);
        if (!d.ok || !Array.isArray(d.orders)) return;
        const mapped: TapeEvent[] = d.orders.slice(0, 12).map((o) => ({
          id: o.id,
          type: "FILL",
          outcome: o.outcome === "no" ? "no" : "yes",
          priceCents: Math.round((o.avgPrice || 0.5) * 100),
          sizeUsd: Math.round(o.amountUsd || 0),
          token: "USDC",
          ago: formatAgo(o.createdAt),
        }));
        setTape(mapped);
      })
      .catch(() => {});
  }, [initialMarket.id]);
  const [intelTab, setIntelTab] = useState<"book" | "match" | "flow" | "rules">(
    match ? "match" : "book"
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => { setNowMs(Date.now()); }, 1000);
    return () => { clearInterval(timer); };
  }, []);

  const historyRange = TIMEFRAME_TO_RANGE[timeframe];
  const marketDetailsQuery = useMarketDetailsQuery(market.id, historyRange);
  const recordedHistory = useMemo(
    () => marketDetailsQuery.data?.history ?? [],
    [marketDetailsQuery.data?.history]
  );
  const hasRecordedHistory = recordedHistory.length >= 2;
  const activeOrderBook: OrderBook = useMemo(() => {
    const fetched = marketDetailsQuery.data?.book;
    if (fetched && (fetched.bids.length > 0 || fetched.asks.length > 0)) {
      return fetched;
    }
    return orderBook;
  }, [marketDetailsQuery.data?.book, orderBook]);

  const yesSeries = useMemo(() => {
    if (!hasRecordedHistory) {
      return [market.yesPrice, market.yesPrice];
    }
    return recordedHistory.map((pt) => Math.max(0.01, Math.min(0.99, pt.p)));
  }, [hasRecordedHistory, recordedHistory, market.yesPrice]);
  const noSeries = useMemo(
    () => yesSeries.map((v) => Math.max(0.01, Math.min(0.99, 1 - v))),
    [yesSeries]
  );
  const signal = useMemo(() => computeOutcomeSignal(market), [market]);
  const yesPct = Math.round(market.yesPrice * 100);
  const noPct = Math.round(market.noPrice * 100);

  const cleanResolutionRule = market.resolutionRule
    .replace(/On-Chain Devnet Pool/gi, "SPARTA Live")
    .replace(/Solana Devnet/gi, "SPARTA Live")
    .replace(/\bDevnet\b/gi, "Live");
  const cleanResolutionSource = market.resolutionSource
    .replace(/On-Chain Devnet Pool/gi, "SPARTA Live")
    .replace(/\bDevnet\b/gi, "Live");

  const momentumBars = useMemo(() => {
    if (!hasRecordedHistory) return [];
    const sampleCount = Math.min(24, yesSeries.length);
    const bars: number[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const idx = Math.min(
        yesSeries.length - 1,
        Math.round((i / Math.max(1, sampleCount - 1)) * (yesSeries.length - 1))
      );
      bars.push(yesSeries[idx] ?? market.yesPrice);
    }
    return bars;
  }, [hasRecordedHistory, yesSeries, market.yesPrice]);

  const dominanceMetric = useMemo(() => {
    const st = match?.stats;
    if (st && typeof st.homePossession === "number" && typeof st.awayPossession === "number") {
      const total = st.homePossession + st.awayPossession || 1;
      return {
        label: "Possession Share",
        leftPct: Math.round((st.homePossession / total) * 100),
        rightPct: Math.round((st.awayPossession / total) * 100),
        leftLabel: match.home.shortName,
        rightLabel: match.away.shortName,
      };
    }
    if (st && typeof st.homeXg === "number" && typeof st.awayXg === "number") {
      const total = st.homeXg + st.awayXg || 1;
      return {
        label: "xG Dominance",
        leftPct: Math.round((st.homeXg / total) * 100),
        rightPct: Math.round((st.awayXg / total) * 100),
        leftLabel: match.home.shortName,
        rightLabel: match.away.shortName,
      };
    }
    if (st && typeof st.homeShotsOnTarget === "number" && typeof st.awayShotsOnTarget === "number") {
      const total = st.homeShotsOnTarget + st.awayShotsOnTarget || 1;
      return {
        label: "Shots on Target Share",
        leftPct: Math.round((st.homeShotsOnTarget / total) * 100),
        rightPct: Math.round((st.awayShotsOnTarget / total) * 100),
        leftLabel: match.home.shortName,
        rightLabel: match.away.shortName,
      };
    }
    return {
      label: "Market-Implied Momentum",
      leftPct: yesPct,
      rightPct: noPct,
      leftLabel: match ? match.home.shortName : "YES",
      rightLabel: match ? match.away.shortName : "NO",
    };
  }, [match, yesPct, noPct]);

  const tacticalFactors = useMemo(() => {
    const factors: Array<{ label: string; detail: string; accent?: boolean }> = [];
    const st = match?.stats;
    if (match && st) {
      if (typeof st.homePossession === "number" && typeof st.awayPossession === "number") {
        const diff = Math.abs(st.homePossession - st.awayPossession);
        const leader = st.homePossession >= st.awayPossession ? match.home.shortName : match.away.shortName;
        const leadVal = Math.max(st.homePossession, st.awayPossession);
        factors.push({
          label: "Ball Control",
          detail:
            diff >= 8
              ? `${leader} controlling tempo at ${leadVal}% possession`
              : `Balanced midfield battle (${st.homePossession}% – ${st.awayPossession}%)`,
        });
      }
      if (typeof st.homeXg === "number" && typeof st.awayXg === "number") {
        const delta = Number((st.homeXg - st.awayXg).toFixed(2));
        const leader = delta >= 0 ? match.home.shortName : match.away.shortName;
        factors.push({
          label: "Chance Quality",
          detail: `${match.home.shortName} ${st.homeXg.toFixed(2)} vs ${match.away.shortName} ${st.awayXg.toFixed(2)} xG (${leader} +${Math.abs(delta).toFixed(2)})`,
          accent: Math.abs(delta) >= 0.4,
        });
      }
      if (typeof st.homeShotsOnTarget === "number" && typeof st.awayShotsOnTarget === "number") {
        factors.push({
          label: "Finishing Pressure",
          detail: `${st.homeShotsOnTarget} – ${st.awayShotsOnTarget} shots on target`,
        });
      }
    }

    factors.push({
      label: "SPARTA Edge Read",
      detail: `${signal.recommendedSide.toUpperCase()} lean · ${Math.round(signal.modelYesProb * 100)}% model vs ${yesPct}% market (${signal.confidence})`,
      accent: true,
    });
    return factors;
  }, [match, signal, yesPct]);

  const activePrice =
    orderType === "limit"
      ? Math.max(0.01, Math.min(0.99, limitCents / 100))
      : outcome === "yes"
        ? market.yesPrice
        : market.noPrice;
  const heldYesShares = heldShares.yes;
  const heldNoShares = heldShares.no;
  const heldSharesForOutcome = outcome === "yes" ? heldYesShares : heldNoShares;
  const positionValueUsd = Number(
    (heldYesShares * market.yesPrice + heldNoShares * market.noPrice).toFixed(2)
  );
  const estShares = activePrice > 0 ? stakeUsd / activePrice : 0;
  const estProfit = Math.max(0, estShares - stakeUsd);
  const proceedsUsd = Number((sellShares * activePrice).toFixed(2));

  // Keep sellShares clamped to heldSharesForOutcome when holdings or outcome change
  useEffect(() => {
    if (tradeSide !== "sell") return;
    setSellShares((prev) => {
      if (heldSharesForOutcome <= 0) return 0;
      if (prev <= 0 || prev > heldSharesForOutcome) {
        return Number(heldSharesForOutcome.toFixed(2));
      }
      return prev;
    });
  }, [tradeSide, heldSharesForOutcome]);

  // Polymarket-Style Pro Dual-Line Chart Geometry (Right-axis 0%–100% + Volume Bars)
  const W = 700;
  const H = 264;
  const PAD_L = 12;
  const PAD_R = 44;
  const PAD_T = 22;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const mapX = (i: number) => PAD_L + (yesSeries.length > 1 ? i / (yesSeries.length - 1) : 1) * plotW;
  const mapY = (v: number) => PAD_T + (1 - v) * plotH;

  const yesCoords = yesSeries.map((v, i) => ({ x: mapX(i), y: mapY(v), v }));
  const noCoords = noSeries.map((v, i) => ({ x: mapX(i), y: mapY(v), v }));

  const yesPath = smoothPath(yesCoords);
  const noPath = smoothPath(noCoords);
  const yesArea = areaUnder(yesCoords, H - PAD_B);
  const noArea = areaUnder(noCoords, H - PAD_B);

  const idx = hoverIdx !== null && hasRecordedHistory ? Math.min(hoverIdx, yesCoords.length - 1) : yesCoords.length - 1;
  const activeYes = yesCoords[idx];
  const activeNo = noCoords[idx];
  const activeTimestampLabel =
    hasRecordedHistory && hoverIdx !== null && recordedHistory[idx]
      ? formatHistoryTimestamp(recordedHistory[idx].t)
      : null;

  const scrubChart = (clientX: number, el: SVGSVGElement) => {
    if (!hasRecordedHistory) return;
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((relX - PAD_L) / plotW) * (yesSeries.length - 1));
    setHoverIdx(Math.max(0, Math.min(yesSeries.length - 1, i)));
  };

  const maxDepth = Math.max(
    ...activeOrderBook.bids.map((b) => b.size),
    ...activeOrderBook.asks.map((a) => a.size),
    1
  );

  const handlePlaceOrder = async () => {
    if (!privyAuthenticated || !privyUser) {
      privyLogin();
      return;
    }
    const orderAmountUsd = tradeSide === "sell" ? proceedsUsd : stakeUsd;
    if (tradeSide === "buy") {
      if (stakeUsd <= 0) {
        setToast("Enter a valid USD amount to buy");
        setTimeout(() => { setToast(null); }, 2800);
        return;
      }
      if (usdcBalance < stakeUsd) {
        playClickSound();
        setToast(
          `Insufficient USDC balance ($${usdcBalance.toFixed(2)}) — Fund your Solana wallet to place live orders`
        );
        setDepositOpen(true);
        return;
      }
    } else {
      if (heldSharesForOutcome <= 0) {
        setToast(`No ${outcome.toUpperCase()} shares held to sell`);
        setTimeout(() => { setToast(null); }, 2800);
        return;
      }
      if (sellShares <= 0 || sellShares > heldSharesForOutcome + 1e-6 || proceedsUsd <= 0) {
        setToast("Enter a valid share quantity within your held position");
        setTimeout(() => { setToast(null); }, 2800);
        return;
      }
    }
    setSubmitting(true);
    const idemKey = `sparta_mkt_${market.id}_${tradeSide}_${outcome}_${Date.now()}`;
    try {
      // --- Live Privy Solana signing ---
      let txSignature: string | undefined;
      if (walletAddress) {
        const connectedWallet =
          privyWallets.find((w) => w.address === walletAddress) ?? privyWallets.at(0);
        if (!connectedWallet) {
          throw new Error("Solana wallet still initializing — please retry in a moment.");
        }
        const tx = await buildTradeTransaction({
          wallet: new PublicKey(connectedWallet.address),
          market,
          side: tradeSide,
          outcome,
          amountUsd: orderAmountUsd,
          slippageBps: 100,
        });
        const { signature } = await solanaTx.signAndSendTransaction({
          transaction: serializeUnsignedTx(tx),
          wallet: connectedWallet,
          chain: SOLANA_CHAIN,
          options: { skipSimulation: true, optimisticBroadcast: true },
        });
        txSignature = b58Encode(signature);
      }
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          marketId: market.id,
          side: tradeSide,
          outcome,
          type: orderType,
          limitPrice: orderType === "limit" ? activePrice : undefined,
          amountUsd: orderAmountUsd,
          maxSlippageBps: 100,
          walletAddress,
          mode: walletAddress ? "solana-devnet" : "simulation",
          txSignature,
          traderHandle: currentHandle(),
        }),
      });
      const data = ownApiBody<OrderFillResponse>(await res.json());
      if (!res.ok || data.averagePrice === undefined) throw new Error(data.error || "Order failed");
      playFillSound();
      const filledCents = Math.round(data.averagePrice * 100);
      const filledShares = Number(data.shares) || (tradeSide === "sell" ? sellShares : estShares);
      setUsdcBalance((b) =>
        Number((tradeSide === "buy" ? Math.max(0, b - orderAmountUsd) : b + orderAmountUsd).toFixed(2))
      );
      setHeldShares((prev) => ({
        ...prev,
        [outcome]: Math.max(
          0,
          Number((prev[outcome] + (tradeSide === "buy" ? filledShares : -filledShares)).toFixed(3))
        ),
      }));
      if (tradeSide === "sell") {
        setSellShares(0);
      }
      void refreshHeldShares();
      setMarket((prev) => ({
        ...prev,
        yesPrice:
          outcome === "yes"
            ? Math.min(0.98, prev.yesPrice + (tradeSide === "buy" ? 0.01 : -0.01))
            : Math.max(0.02, prev.yesPrice - (tradeSide === "buy" ? 0.01 : -0.01)),
        noPrice:
          outcome === "no"
            ? Math.min(0.98, prev.noPrice + (tradeSide === "buy" ? 0.01 : -0.01))
            : Math.max(0.02, prev.noPrice - (tradeSide === "buy" ? 0.01 : -0.01)),
        volume24h: prev.volume24h + orderAmountUsd,
      }));
      setTape((prev) => [
        {
          id: `live_${Date.now()}`,
          type: "FILL",
          outcome,
          priceCents: filledCents,
          sizeUsd: Math.round(orderAmountUsd),
          token: payToken,
          ago: "Now",
        },
        ...prev.slice(0, 7),
      ]);
      setToast(
        `${tradeSide === "buy" ? "Bought" : "Sold"} ${outcome.toUpperCase()} @ ${filledCents}¢ · ${filledShares.toFixed(1)} shares`
      );
      setTimeout(() => { setToast(null); }, 3200);
    } catch (err) {
      setToast(err instanceof Error && err.message ? err.message : "Order could not fill");
      setTimeout(() => { setToast(null); }, 4200);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-4 pb-32 lg:pb-12">
      {/* Compact Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/app"
            prefetch
            onClick={() => { playClickSound(); }}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="truncate text-[13px] text-[var(--muted)]">{market.league}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-[var(--yes-ink)]">
          {market.venue === "polymarket" && (
            <button
              type="button"
              onClick={async () => {
                playClickSound();
                try {
                  const res = await fetch("/api/pmamm/launch", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      sourceMarketId: market.id,
                      sport: market.sport,
                      league: market.league,
                      question: market.question,
                      yesPrice: market.yesPrice,
                      creatorHandle: currentHandle(),
                      creatorWallet: walletAddress,
                    }),
                  });
                  const data = ownApiBody<LaunchResponse>(await res.json());
                  if (res.ok && data.market?.id) {
                    window.location.href = `/app/market/${encodeURIComponent(data.market.id)}`;
                  }
                } catch {
                  setToast("Could not create market");
                  setTimeout(() => { setToast(null); }, 3000);
                }
              }}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--accent)] px-3 text-[12px] font-bold text-white transition hover:brightness-110"
            >
              <Zap className="h-3.5 w-3.5" />
              Create on SPARTA
            </button>
          )}
          {market.venue === "world" ? (
            <WorldIcon size={16} />
          ) : market.venue === "polymarket" ? (
            <PolymarketIcon size={16} />
          ) : (
            <Zap className="h-4 w-4 text-[var(--gold)]" />
          )}
          <span>
            {market.venue === "world"
              ? "World"
              : market.venue === "polymarket"
                ? "Polymarket"
                : "SPARTA"}
          </span>
        </div>
      </div>

      {/* PRO 2-COLUMN ASYMMETRIC COMMAND LAYOUT (Desktop: Left 8-col Context+Chart+Intel / Right 4-col Sticky Ticket) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (8 cols) */}
        <div className="space-y-4 lg:col-span-8">
          {/* 1. COMPACT MARKET HEADER */}
          <section className="gloss-card squircle-lg p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                {match?.status === "live" && (
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--no-soft)] px-2 py-0.5 text-[12px] font-semibold text-[var(--live)] tabular-nums">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
                    Live {match.clock}
                  </span>
                )}
                <span className="hidden truncate text-[12px] text-[var(--muted)] sm:inline">
                  {market.league}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[12px] text-[var(--muted)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[var(--accent)]" />
                  {formatCountdown(market.closeAt, nowMs)}
                </span>
                <span>${(market.volume24h / 1000).toFixed(1)}k vol</span>
              </div>
            </div>

            {match && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
                <ClubBadge
                  code={match.home.abbr}
                  name={match.home.shortName || match.home.name}
                  logo={match.home.logo}
                  sport={match.sport}
                  size={20}
                />
                <span className="shrink-0 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[15px] font-semibold text-[var(--ink)] tabular-nums">
                  {formatMatchScoreBadge(match)}
                </span>
                <ClubBadge
                  code={match.away.abbr}
                  name={match.away.shortName || match.away.name}
                  logo={match.away.logo}
                  sport={match.sport}
                  size={20}
                />
              </div>
            )}

            <h1 className="mt-3 text-[20px] leading-snug font-semibold tracking-[-0.015em] text-[var(--ink)] sm:text-[24px]">
              {market.question}
            </h1>

            {/* Crowd Probability Bar */}
            <div className="mt-3.5 flex items-center gap-3 tabular-nums">
              <span className="text-[13px] font-semibold text-[var(--yes-ink)]">Yes {yesPct}%</span>
              <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--no-soft)]">
                <div
                  className="h-full rounded-l-full bg-[var(--yes)] transition-all duration-500"
                  style={{ width: `${yesPct}%` }}
                />
              </div>
              <span className="text-[13px] font-semibold text-[var(--no-ink)]">No {noPct}%</span>
            </div>
          </section>

          {/* 2. MOBILE-ONLY INLINE TRADE TICKET (Immediately after Header on mobile!) */}
          <div className="lg:hidden">
            <TradeTicketCard
              tradeSide={tradeSide}
              setTradeSide={setTradeSide}
              outcome={outcome}
              setOutcome={setOutcome}
              orderType={orderType}
              setOrderType={setOrderType}
              limitCents={limitCents}
              setLimitCents={setLimitCents}
              payToken={payToken}
              setPayToken={setPayToken}
              stakeUsd={stakeUsd}
              setStakeUsd={setStakeUsd}
              sellShares={sellShares}
              setSellShares={setSellShares}
              yesPct={yesPct}
              noPct={noPct}
              activePrice={activePrice}
              estShares={estShares}
              estProfit={estProfit}
              proceedsUsd={proceedsUsd}
              positionValueUsd={positionValueUsd}
              heldSharesForOutcome={heldSharesForOutcome}
              submitting={submitting}
              handlePlaceOrder={handlePlaceOrder}
              venue={market.venue}
              heldShares={heldShares}
              solPriceUsd={solPriceUsd}
            />
          </div>

          {/* 3. PRO DUAL-LINE INTERACTIVE CHART (Smooth Bezier + Volume Bars + Touch/Mouse Scrub) */}
          <section className="gloss-card squircle-lg p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--yes-ink)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--yes)]" />
                  Yes {Math.round((activeYes?.v ?? market.yesPrice) * 100)}¢
                </span>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--no-ink)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--no)]" />
                  No {Math.round((activeNo?.v ?? market.noPrice) * 100)}¢
                </span>
                <span className="hidden text-[12px] text-[var(--muted)] sm:inline">
                  {marketDetailsQuery.isLoading
                    ? "Loading recorded history…"
                    : !hasRecordedHistory
                      ? `Live on-chain pool · Current price ${yesPct}¢`
                      : activeTimestampLabel || "Recorded history"}
                </span>
              </div>

              <div className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-0.5">
                {(["1H", "6H", "24H", "ALL"] as const).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setTimeframe(tf);
                      setHoverIdx(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                      timeframe === tf
                        ? "bg-[var(--ink)] text-[var(--bg)]"
                        : "text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 overflow-hidden touch-pan-y">
              {yesCoords.length < 2 || !activeYes || !activeNo ? (
                <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-6 text-center text-[13px] font-medium text-[var(--muted)]">
                  {history.state === "loading"
                    ? "Loading price history…"
                    : history.state === "error"
                      ? "Couldn't load price history. The prices above are the current ones."
                      : market.clobTokenId
                        ? "No trades recorded in this range."
                        : "No price history for this market yet. The prices above are the current ones."}
                </div>
              ) : (
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="h-64 w-full cursor-crosshair select-none"
                onMouseLeave={() => { setHoverIdx(null); }}
                onMouseMove={(e) => { scrubChart(e.clientX, e.currentTarget); }}
                onTouchStart={(e) => {
                  const touch = e.touches.item(0);
                      if (touch) scrubChart(touch.clientX, e.currentTarget);
                }}
                onTouchMove={(e) => {
                  const touch = e.touches.item(0);
                      if (touch) scrubChart(touch.clientX, e.currentTarget);
                }}
                onTouchEnd={() => { setHoverIdx(null); }}
              >
                <defs>
                  <linearGradient id="pmYesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--yes)" stopOpacity="0.24" />
                    <stop offset="80%" stopColor="var(--yes)" stopOpacity="0.02" />
                    <stop offset="100%" stopColor="var(--yes)" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="pmNoGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--no)" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="var(--no)" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Subtle Horizontal Grid + Right-Axis Percentage Ticks */}
                {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                  const y = mapY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={PAD_L}
                        x2={W - PAD_R}
                        y1={y}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray={tick === 0.5 ? "0" : "3 4"}
                        strokeOpacity={tick === 0.5 ? "0.9" : "0.7"}
                      />
                      <text
                        x={W - PAD_R + 8}
                        y={y + 3.5}
                        textAnchor="start"
                        className="fill-[var(--muted)] text-[10px] font-bold"
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* Real recorded curves when history exists; honest flat price indicator otherwise */}
                {hasRecordedHistory ? (
                  <>
                    <path d={yesArea} fill="url(#pmYesGrad)" />
                    <path d={noArea} fill="url(#pmNoGrad)" />
                    <path
                      d={yesPath}
                      fill="none"
                      stroke="var(--yes)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={noPath}
                      fill="none"
                      stroke="var(--no)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeOpacity="0.9"
                    />
                  </>
                ) : (
                  <>
                    <line
                      x1={PAD_L}
                      x2={W - PAD_R}
                      y1={mapY(market.yesPrice)}
                      y2={mapY(market.yesPrice)}
                      stroke="var(--yes)"
                      strokeWidth="2.4"
                      strokeDasharray="6 4"
                    />
                    <line
                      x1={PAD_L}
                      x2={W - PAD_R}
                      y1={mapY(market.noPrice)}
                      y2={mapY(market.noPrice)}
                      stroke="var(--no)"
                      strokeWidth="1.8"
                      strokeDasharray="4 4"
                      strokeOpacity="0.65"
                    />
                    <text
                      x={PAD_L + plotW / 2}
                      y={H - PAD_B - 10}
                      textAnchor="middle"
                      className="fill-[var(--muted)] text-[11px] font-semibold"
                    >
                      {marketDetailsQuery.isLoading
                        ? "Loading recorded price history…"
                        : `Live on-chain pool · Current price ${yesPct}¢`}
                    </text>
                  </>
                )}

                {/* Crosshair + Floating Tooltip Pill + Dual Pulsing Live Beacons */}
                <line
                  x1={activeYes.x}
                  x2={activeYes.x}
                  y1={PAD_T}
                  y2={H - PAD_B}
                  stroke="var(--muted)"
                  strokeOpacity="0.4"
                  strokeDasharray="2 3"
                />
                <circle
                  cx={activeYes.x}
                  cy={activeYes.y}
                  r="8"
                  fill="var(--yes)"
                  fillOpacity="0.22"
                  className={hoverIdx === null ? "live-dot" : ""}
                />
                <circle cx={activeYes.x} cy={activeYes.y} r="4.5" fill="var(--yes)" stroke="var(--surface)" strokeWidth="2" />
                <circle
                  cx={activeNo.x}
                  cy={activeNo.y}
                  r="7"
                  fill="var(--no)"
                  fillOpacity="0.18"
                  className={hoverIdx === null ? "live-dot" : ""}
                />
                <circle cx={activeNo.x} cy={activeNo.y} r="4" fill="var(--no)" stroke="var(--surface)" strokeWidth="2" />
              </svg>
              )}
            </div>
          </section>

          {/* 4. TABBED MARKET INTELLIGENCE PANEL (Zero Vertical Scroll Bloat!) */}
          <section className="gloss-card squircle-lg p-4 sm:p-5">
            <div role="tablist" className="no-scrollbar -mx-4 -mt-1 flex overflow-x-auto border-b border-[var(--border)] px-2 sm:-mx-5 sm:px-3">
              {(
                [
                  ...(match ? [{ id: "match" as const, label: "Live Match" }] : []),
                  { id: "book" as const, label: "Order Book" },
                  { id: "flow" as const, label: "Live Flow" },
                  { id: "rules" as const, label: "Edge & Rules" },
                ]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setIntelTab(t.id);
                  }}
                  role="tab"
                  aria-selected={intelTab === t.id}
                  className={`relative h-11 shrink-0 whitespace-nowrap px-3 text-[13px] transition hover:text-[var(--ink)] ${
                    intelTab === t.id ? "font-semibold text-[var(--ink)]" : "font-medium text-[var(--muted)]"
                  }`}
                >
                  {t.label}
                  {intelTab === t.id && (
                    <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[var(--accent-2)]" />
                  )}
                </button>
              ))}
            </div>

            {/* Tab: Live Match Details */}
            {intelTab === "match" && match && (
              <div className="mt-4 space-y-4">
                {match.stats && (
                  <div className="space-y-3 tabular-nums">
                    {(
                      [
                        { label: "Possession", home: match.stats.homePossession, away: match.stats.awayPossession, fmt: (v: number) => `${v}%` },
                        { label: "Expected goals", home: match.stats.homeXg, away: match.stats.awayXg, fmt: (v: number) => v.toFixed(2) },
                        { label: "Shots on target", home: match.stats.homeShotsOnTarget, away: match.stats.awayShotsOnTarget, fmt: (v: number) => String(v) },
                      ]
                    )
                      // Only real numbers: a stat the feed did not send is left out, never filled with a made-up value.
                      .filter((st): st is { label: string; home: number; away: number; fmt: (v: number) => string } =>
                        typeof st.home === "number" && typeof st.away === "number"
                      )
                      .map((st) => {
                      const total = st.home + st.away || 1;
                      return (
                        <div key={st.label}>
                          <div className="flex items-baseline justify-between text-[14px]">
                            <span className="font-semibold text-[var(--ink)]">{st.fmt(st.home)}</span>
                            <span className="text-[12px] text-[var(--muted)]">{st.label}</span>
                            <span className="font-semibold text-[var(--ink)]">{st.fmt(st.away)}</span>
                          </div>
                          <div className="mt-1.5 flex h-1 gap-1">
                            <div className="flex flex-1 justify-end overflow-hidden rounded-full bg-[var(--surface-3)]">
                              <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${(st.home / total) * 100}%` }} />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
                              <div className="h-full rounded-full bg-[var(--muted)]" style={{ width: `${(st.away / total) * 100}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {match.events.length > 0 && (
                  <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                    {match.events.slice(0, 5).map((ev) => (
                      <li key={ev.id} className="flex items-start gap-3 py-2.5 text-[13px]">
                        <span className="w-8 shrink-0 font-semibold text-[var(--muted)] tabular-nums">{ev.minute}</span>
                        <span className="min-w-0 flex-1 text-[var(--ink)]">{ev.headline}</span>
                        {ev.impactBps ? (
                          <span
                            className={`shrink-0 font-semibold tabular-nums ${ev.impactBps > 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"}`}
                            title="Move in the Yes price"
                          >
                            {ev.impactBps > 0 ? "▲" : "▼"}
                            {Math.abs(ev.impactBps / 100).toFixed(1)}¢
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Tab: Order Book */}
            {intelTab === "book" && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-[13px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {activeOrderBook.source === "polymarket-clob"
                      ? "Live Polymarket CLOB depth"
                      : "Order book depth"}
                  </span>
                  <span className="tabular-nums">
                    {activeOrderBook.bids.length > 0 && activeOrderBook.asks.length > 0
                      ? `Spread ${(activeOrderBook.spreadBps / 100).toFixed(1)}¢`
                      : "No live spread"}
                  </span>
                </div>
                {activeOrderBook.bids.length === 0 && activeOrderBook.asks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-4 py-6 text-center text-[13px] text-[var(--muted)]">
                    No live CLOB order book depth available for this market yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      {activeOrderBook.bids.slice(0, 5).map((b, i) => (
                        <div key={i} className="relative flex justify-between overflow-hidden rounded-lg border border-[var(--border)] px-3 py-2 text-[13px] font-medium tabular-nums">
                          <div className="absolute inset-y-0 left-0 bg-[var(--yes-soft)]" style={{ width: `${Math.min(100, (b.size / maxDepth) * 100)}%` }} />
                          <span className="relative text-[var(--yes-ink)]">BID {Math.round(b.price * 100)}¢</span>
                          <span className="relative text-[var(--ink)]">${b.size.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1.5">
                      {activeOrderBook.asks.slice(0, 5).map((a, i) => (
                        <div key={i} className="relative flex justify-between overflow-hidden rounded-lg border border-[var(--border)] px-3 py-2 text-[13px] font-medium tabular-nums">
                          <div className="absolute inset-y-0 left-0 bg-[var(--no-soft)]" style={{ width: `${Math.min(100, (a.size / maxDepth) * 100)}%` }} />
                          <span className="relative text-[var(--no-ink)]">ASK {Math.round(a.price * 100)}¢</span>
                          <span className="relative text-[var(--ink)]">${a.size.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab: Live Flow */}
            {intelTab === "flow" && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[13px] text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-[var(--yes-ink)]" />
                    Recent SPARTA fills
                  </span>
                  <span className="text-[var(--yes-ink)]">Live</span>
                </div>
                {tape.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-4 py-6 text-center text-[13px] text-[var(--muted)]">
                    No recent SPARTA fills on this market yet.
                  </div>
                ) : (
                  tape.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2 border-b border-[var(--border)] py-2 text-[13px] tabular-nums last:border-0">
                      <span className={`capitalize ${ev.outcome === "yes" ? "font-semibold text-[var(--yes-ink)]" : "font-semibold text-[var(--no-ink)]"}`}>
                        {ev.type} {ev.outcome === "yes" ? "Yes" : "No"} {ev.priceCents}¢
                      </span>
                      <span className="font-medium text-[var(--ink)]">
                        {ev.token === "SOL" ? `${(ev.sizeUsd / solPriceUsd).toFixed(2)} SOL` : `$${ev.sizeUsd}`}
                      </span>
                      <span className="text-[12px] text-[var(--muted)]">{ev.ago}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab: Outcome Edge & Resolution Rules */}
            {intelTab === "rules" && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-[var(--accent)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    What the model says
                  </span>
                  <span className="tabular-nums">
                    {Math.round(signal.modelYesProb * 100)}% Yes ({signal.edgePct >= 0 ? "+" : ""}{signal.edgePct}%)
                  </span>
                </div>
                <p className="text-[14px] leading-relaxed text-[var(--ink-2)]">{signal.summary}</p>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[13px] leading-relaxed text-[var(--ink-2)]">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>{cleanResolutionRule}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-[var(--yes-ink)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Settlement: {cleanResolutionSource}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT STICKY ACTION RAIL (4 cols on desktop — stays pinned while reading chart & tabs!) */}
        <aside className="hidden lg:col-span-4 lg:sticky lg:top-6 lg:block">
          <TradeTicketCard
            tradeSide={tradeSide}
            setTradeSide={setTradeSide}
            outcome={outcome}
            setOutcome={setOutcome}
            orderType={orderType}
            setOrderType={setOrderType}
            limitCents={limitCents}
            setLimitCents={setLimitCents}
            payToken={payToken}
            setPayToken={setPayToken}
            stakeUsd={stakeUsd}
            setStakeUsd={setStakeUsd}
            sellShares={sellShares}
            setSellShares={setSellShares}
            yesPct={yesPct}
            noPct={noPct}
            activePrice={activePrice}
            estShares={estShares}
            estProfit={estProfit}
            proceedsUsd={proceedsUsd}
            positionValueUsd={positionValueUsd}
            heldSharesForOutcome={heldSharesForOutcome}
            submitting={submitting}
            handlePlaceOrder={handlePlaceOrder}
            venue={market.venue}
            heldShares={heldShares}
            solPriceUsd={solPriceUsd}
          />
        </aside>
      </div>

      {/* FULL-WIDTH DETAILED MATCH CENTRE & SPARTA INTELLIGENCE (Not buried in a sidebar!) */}
      <section className="gloss-card squircle-lg space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
              Match Centre &amp; Sports Intelligence
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[var(--ink)]">
              {match
                ? `${match.home.name} vs ${match.away.name}`
                : market.question}
            </h2>
          </div>
          {match && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
              <span className="rounded-full bg-[var(--surface-2)] px-3 py-1 font-semibold text-[var(--ink)]">
                {match.league}
              </span>
              <span className="rounded-full bg-[var(--yes-soft)] px-3 py-1 font-bold text-[var(--yes-ink)] tabular-nums">
                {match.clock}
              </span>
              {match.venueName && (
                <span className="rounded-full border border-[var(--border)] px-3 py-1">
                  {match.venueName}
                </span>
              )}
            </div>
          )}
        </div>

        {/* 4-Column Probability & Pricing Architecture Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="text-[11px] font-semibold text-[var(--muted)]">SPARTA Fair Forecast</div>
            <div className="mt-1 text-xl font-extrabold text-[var(--accent)] tabular-nums">
              {Math.round(signal.modelYesProb * 100)}% YES
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="text-[11px] font-semibold text-[var(--muted)]">Market Midpoint</div>
            <div className="mt-1 text-xl font-extrabold text-[var(--ink)] tabular-nums">
              {yesPct}¢ YES
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="text-[11px] font-semibold text-[var(--muted)]">Model Deviation</div>
            <div
              className={`mt-1 text-xl font-extrabold tabular-nums ${
                signal.edgePct >= 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"
              }`}
            >
              {signal.edgePct >= 0 ? "+" : ""}
              {signal.edgePct}%
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="text-[11px] font-semibold text-[var(--muted)]">Executable Quote</div>
            <div className="mt-1 text-sm font-bold text-[var(--ink)] tabular-nums">
              Buy {yesPct}¢ · Sell {noPct}¢
            </div>
          </div>
        </div>

        {/* Compact Match Momentum & Tactics / Game Plan Visual */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Monochrome + Cobalt SVG Momentum Sparkline & Dominance Bar */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  Match Momentum
                </span>
              </div>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                {match?.status === "live" ? `Live · ${match.clock}` : "SPARTA Live"}
              </span>
            </div>

            {momentumBars.length >= 2 ? (
              <svg
                viewBox="0 0 360 64"
                className="h-16 w-full select-none"
                role="img"
                aria-label="Match momentum sparkline"
              >
                <line
                  x1="0"
                  x2="360"
                  y1="32"
                  y2="32"
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                />
                {momentumBars.map((val, i) => {
                  const delta = val - 0.5;
                  const barH = Math.max(2, Math.round(Math.abs(delta) * 56 * 10) / 10);
                  const x = Math.round((i * (360 / momentumBars.length) + 3) * 10) / 10;
                  const y = delta >= 0 ? Math.round((32 - barH) * 10) / 10 : 32;
                  return (
                    <rect
                      key={i}
                      x={x}
                      y={y}
                      width="8"
                      height={barH}
                      rx="2"
                      fill={delta >= 0 ? "var(--accent)" : "var(--ink)"}
                      fillOpacity={delta >= 0 ? "0.8" : "0.28"}
                    />
                  );
                })}
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={momentumBars
                    .map((val, i) => {
                      const x = Math.round((i * (360 / momentumBars.length) + 7) * 10) / 10;
                      const y = Math.round((58 - val * 52) * 10) / 10;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                />
              </svg>
            ) : (
              <div className="flex h-16 items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)]/60 px-3 text-center text-[11px] font-medium text-[var(--muted)] tabular-nums">
                Live on-chain pool · Current price {yesPct}¢
              </div>
            )}

            <div className="space-y-1.5 tabular-nums">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--ink)]">
                  {dominanceMetric.leftLabel} {dominanceMetric.leftPct}%
                </span>
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  {dominanceMetric.label}
                </span>
                <span className="font-semibold text-[var(--ink)]">
                  {dominanceMetric.rightPct}% {dominanceMetric.rightLabel}
                </span>
              </div>
              <div className="flex h-1.5 overflow-hidden rounded-full bg-[var(--surface-3)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-500"
                  style={{ width: `${dominanceMetric.leftPct}%` }}
                />
                <div
                  className="h-full bg-[var(--ink)]/35 transition-all duration-500"
                  style={{ width: `${dominanceMetric.rightPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Tactics & Game Plan Factors */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                Tactics &amp; Game Plan
              </span>
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                {signal.confidence} Signal
              </span>
            </div>

            <ul className="space-y-2 text-[12.5px]">
              {tacticalFactors.map((f) => (
                <li
                  key={f.label}
                  className="flex items-start justify-between gap-2 border-b border-[var(--border)]/70 pb-1.5 last:border-0 last:pb-0"
                >
                  <span className="shrink-0 font-semibold text-[var(--muted)]">{f.label}</span>
                  <span
                    className={`text-right font-medium tabular-nums ${
                      f.accent ? "text-[var(--accent)]" : "text-[var(--ink)]"
                    }`}
                  >
                    {f.detail}
                  </span>
                </li>
              ))}
            </ul>

            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              {signal.summary}
            </p>
          </div>
        </div>

        {/* Full-Width Live Stats & Play-by-Play Timeline when fixture is matched */}
        {match ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                <span>{match.home.shortName}</span>
                <span>Live Match Stats</span>
                <span>{match.away.shortName}</span>
              </div>
              {match.stats &&
              (match.stats.homePossession !== undefined ||
                match.stats.homeShots !== undefined ||
                match.stats.homeShotsOnTarget !== undefined ||
                match.stats.homeXg !== undefined) ? (
                <div className="space-y-3 tabular-nums">
                  {[
                    match.stats.homePossession !== undefined && match.stats.awayPossession !== undefined
                      ? {
                          label: "Possession",
                          home: match.stats.homePossession,
                          away: match.stats.awayPossession,
                          fmt: (v: number) => `${v}%`,
                        }
                      : null,
                    match.stats.homeXg !== undefined && match.stats.awayXg !== undefined
                      ? {
                          label: "Expected Goals (xG)",
                          home: match.stats.homeXg,
                          away: match.stats.awayXg,
                          fmt: (v: number) => v.toFixed(2),
                        }
                      : null,
                    match.stats.homeShots !== undefined && match.stats.awayShots !== undefined
                      ? {
                          label: "Total Shots",
                          home: match.stats.homeShots,
                          away: match.stats.awayShots,
                          fmt: (v: number) => String(v),
                        }
                      : null,
                    match.stats.homeShotsOnTarget !== undefined && match.stats.awayShotsOnTarget !== undefined
                      ? {
                          label: "Shots on Target",
                          home: match.stats.homeShotsOnTarget,
                          away: match.stats.awayShotsOnTarget,
                          fmt: (v: number) => String(v),
                        }
                      : null,
                  ]
                    .filter((x): x is NonNullable<typeof x> => x !== null)
                    .map((st) => {
                      const total = st.home + st.away || 1;
                      return (
                        <div key={st.label}>
                          <div className="flex items-baseline justify-between text-sm">
                            <span className="font-bold text-[var(--ink)]">{st.fmt(st.home)}</span>
                            <span className="text-xs text-[var(--muted)]">{st.label}</span>
                            <span className="font-bold text-[var(--ink)]">{st.fmt(st.away)}</span>
                          </div>
                          <div className="mt-1.5 flex h-1.5 gap-1">
                            <div className="flex flex-1 justify-end overflow-hidden rounded-full bg-[var(--surface-3)]">
                              <div className="h-full rounded-full bg-[var(--ink)]" style={{ width: `${(st.home / total) * 100}%` }} />
                            </div>
                            <div className="flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
                              <div className="h-full rounded-full bg-[var(--muted)]" style={{ width: `${(st.away / total) * 100}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-[var(--muted)]">
                  Live match box-score statistics appear once the fixture kicks off.
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-[var(--border)] p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Key Match Events &amp; Timeline
              </div>
              {match.events.length > 0 ? (
                <ul className="divide-y divide-[var(--border)]">
                  {match.events.slice(0, 8).map((ev) => (
                    <li key={ev.id} className="flex items-start gap-3 py-2 text-[13px]">
                      <span className="w-10 shrink-0 font-semibold text-[var(--muted)] tabular-nums">
                        {ev.minute || "—"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[var(--ink)]">{ev.headline}</div>
                        {ev.detail && <div className="text-xs text-[var(--muted)]">{ev.detail}</div>}
                      </div>
                      {ev.impactBps ? (
                        <span
                          className={`shrink-0 font-semibold tabular-nums ${
                            ev.impactBps > 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"
                          }`}
                        >
                          {ev.impactBps > 0 ? "▲" : "▼"}
                          {Math.abs(ev.impactBps / 100).toFixed(1)}¢
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-6 text-center text-xs text-[var(--muted)]">
                  No key match events recorded yet.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 text-[13px] leading-relaxed text-[var(--ink-2)]">
            {signal.summary}
          </div>
        )}
      </section>

      {toast && (
        <div className="animate-fill-pop fixed right-4 bottom-6 z-50">
          <div className="gloss-card squircle-md flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--yes-ink)]" />
            {toast}
          </div>
        </div>
      )}

      <DepositModal
        open={depositOpen}
        onClose={() => { setDepositOpen(false); }}
        walletAddress={walletAddress}
        onOpenAuth={() => { privyLogin(); }}
        onBalanceSynced={(usdc) => { setUsdcBalance(usdc); }}
      />
    </div>
  );
}

function TradeTicketCard({
  tradeSide,
  setTradeSide,
  outcome,
  setOutcome,
  orderType,
  setOrderType,
  limitCents,
  setLimitCents,
  payToken,
  setPayToken,
  stakeUsd,
  setStakeUsd,
  sellShares,
  setSellShares,
  yesPct,
  noPct,
  activePrice,
  estShares,
  estProfit,
  proceedsUsd,
  positionValueUsd,
  heldSharesForOutcome,
  submitting,
  handlePlaceOrder,
  venue,
  heldShares,
  solPriceUsd = SOL_PRICE_FALLBACK,
}: {
  tradeSide: "buy" | "sell";
  setTradeSide: (v: "buy" | "sell") => void;
  outcome: "yes" | "no";
  setOutcome: (v: "yes" | "no") => void;
  orderType: "market" | "limit";
  setOrderType: (v: "market" | "limit") => void;
  limitCents: number;
  setLimitCents: React.Dispatch<React.SetStateAction<number>>;
  payToken: "USDC" | "SOL";
  setPayToken: (v: "USDC" | "SOL") => void;
  stakeUsd: number;
  setStakeUsd: (v: number) => void;
  sellShares: number;
  setSellShares: (v: number) => void;
  yesPct: number;
  noPct: number;
  activePrice: number;
  estShares: number;
  estProfit: number;
  proceedsUsd: number;
  positionValueUsd: number;
  heldSharesForOutcome: number;
  submitting: boolean;
  handlePlaceOrder: () => void;
  venue: string;
  heldShares: { yes: number; no: number };
  solPriceUsd?: number;
}) {
  const outcomeLabel = outcome === "yes" ? "YES" : "NO";
  const activeCents = Math.round(activePrice * 100);
  const hasPosition = heldShares.yes > 0 || heldShares.no > 0;
  const sellDisabled =
    tradeSide === "sell" &&
    (heldSharesForOutcome <= 0 ||
      sellShares <= 0 ||
      sellShares > heldSharesForOutcome + 1e-6 ||
      proceedsUsd <= 0);
  const buyDisabled = tradeSide === "buy" && stakeUsd <= 0;
  const isDisabled = submitting || buyDisabled || sellDisabled;

  const ctaLabel = (() => {
    if (submitting) return "Filling...";
    if (tradeSide === "sell") {
      if (heldSharesForOutcome <= 0) return `No ${outcomeLabel} shares held`;
      if (sellShares <= 0) return "Enter shares to sell";
      if (sellShares > heldSharesForOutcome + 1e-6) return "Exceeds held shares";
      return `Sell ${sellShares.toFixed(1)} ${outcomeLabel} · $${proceedsUsd.toFixed(2)}`;
    }
    return `Buy ${outcome === "yes" ? "Yes" : "No"} · ${
      payToken === "SOL" ? `${(stakeUsd / solPriceUsd).toFixed(3)} SOL` : `$${stakeUsd}`
    }`;
  })();

  return (
    <section className="gloss-card squircle-lg space-y-4 p-4 sm:p-5">
      {/* Row 1: Buy/Sell + Market/Limit */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-xl bg-[var(--surface-2)] p-0.5 text-[13px] font-semibold">
          {(["buy", "sell"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                playClickSound();
                setTradeSide(s);
              }}
              className={`rounded-lg px-3.5 py-1.5 capitalize transition ${
                tradeSide === s ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-[var(--muted)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex rounded-xl bg-[var(--surface-2)] p-0.5 text-[12px] font-medium">
          {(["market", "limit"] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => {
                playClickSound();
                setOrderType(tp);
                setLimitCents(outcome === "yes" ? yesPct : noPct);
              }}
              className={`rounded-lg px-2.5 py-1.5 capitalize transition ${
                orderType === tp ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-[var(--muted)]"
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {/* Compact "Your Position" Pill Bar (whenever user holds shares in this market) */}
      {hasPosition && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 px-3 py-2 text-[12px] tabular-nums">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--ink)]">
            <span className="rounded-md bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Your Position
            </span>
            <span>
              YES: <span className="text-[var(--yes-ink)]">{heldShares.yes.toFixed(1)} sh</span>
              {" · "}
              NO: <span className="text-[var(--no-ink)]">{heldShares.no.toFixed(1)} sh</span>
            </span>
          </div>
          <span className="font-bold text-[var(--ink)]">≈ ${positionValueUsd.toFixed(2)}</span>
        </div>
      )}

      {/* Row 2: Strict YES / NO Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setOutcome("yes");
            setLimitCents(yesPct);
          }}
          className={`flex min-h-12 items-center justify-between rounded-xl border px-3.5 text-[15px] font-semibold tabular-nums transition ${
            outcome === "yes"
              ? "border-[var(--yes)] bg-[var(--yes)] text-white"
              : "border-[var(--yes)]/25 bg-[var(--yes-soft)] text-[var(--yes-ink)]"
          }`}
        >
          <span>Yes</span>
          <span className="text-[17px]">{yesPct}¢</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setOutcome("no");
            setLimitCents(noPct);
          }}
          className={`flex min-h-12 items-center justify-between rounded-xl border px-3.5 text-[15px] font-semibold tabular-nums transition ${
            outcome === "no"
              ? "border-[var(--no)] bg-[var(--no)] text-white"
              : "border-[var(--no)]/25 bg-[var(--no-soft)] text-[var(--no-ink)]"
          }`}
        >
          <span>No</span>
          <span className="text-[17px]">{noPct}¢</span>
        </button>
      </div>

      {/* Row 3: BUY Amount (USDC/SOL) OR SELL Shares (25% / 50% / 75% / MAX) */}
      {tradeSide === "buy" ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px] text-[var(--muted)]">
            <span>Amount</span>
            <div className="flex items-center gap-1">
              {(["USDC", "SOL"] as const).map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setPayToken(tok);
                  }}
                  className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[12px] font-medium transition ${
                    payToken === tok
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
                  }`}
                >
                  {tok === "USDC" ? <UsdcIcon size={12} /> : <SolIcon size={12} />}
                  {tok}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-[15px] font-semibold text-[var(--muted)]">
              $
            </span>
            <input
              type="number"
              min={1}
              step={1}
              inputMode="decimal"
              aria-label="Amount in USD"
              value={stakeUsd > 0 ? stakeUsd : ""}
              onChange={(e) => {
                const v = Number(e.target.value);
                setStakeUsd(Number.isFinite(v) && v >= 0 ? v : 0);
              }}
              placeholder="25"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-7 pr-16 text-[15px] font-semibold text-[var(--ink)] tabular-nums outline-none transition focus:border-[var(--accent)]"
            />
            <span className="pointer-events-none absolute right-3 text-[12px] font-semibold text-[var(--muted)]">
              {payToken}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[10, 25, 50, 100].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  playClickSound();
                  setStakeUsd(amt);
                }}
                className={`h-9 rounded-xl border text-[13px] font-semibold tabular-nums transition ${
                  stakeUsd === amt
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                    : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12.5px] text-[var(--muted)] tabular-nums">
            <span>Shares to sell</span>
            <span className="font-semibold text-[var(--ink)]">
              Available to sell: {heldSharesForOutcome.toFixed(1)} {outcomeLabel} shares
            </span>
          </div>

          <div className="relative flex items-center">
            <input
              type="number"
              min={0}
              max={heldSharesForOutcome}
              step={0.1}
              inputMode="decimal"
              aria-label="Shares to sell"
              disabled={heldSharesForOutcome <= 0}
              value={sellShares > 0 ? sellShares : ""}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isFinite(v) || v < 0) {
                  setSellShares(0);
                  return;
                }
                setSellShares(Number(v.toFixed(3)));
              }}
              placeholder={heldSharesForOutcome > 0 ? heldSharesForOutcome.toFixed(1) : "0.0"}
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-3.5 pr-20 text-[15px] font-semibold text-[var(--ink)] tabular-nums outline-none transition focus:border-[var(--accent)] disabled:opacity-50"
            />
            <span className="pointer-events-none absolute right-3 text-[12px] font-semibold text-[var(--muted)]">
              {outcomeLabel} sh
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { label: "25%", pct: 0.25 },
                { label: "50%", pct: 0.5 },
                { label: "75%", pct: 0.75 },
                { label: "MAX", pct: 1 },
              ] as const
            ).map(({ label, pct }) => {
              const targetShares =
                pct === 1
                  ? Number(heldSharesForOutcome.toFixed(3))
                  : Number((heldSharesForOutcome * pct).toFixed(2));
              const isSelected =
                heldSharesForOutcome > 0 && Math.abs(sellShares - targetShares) < 0.015;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={heldSharesForOutcome <= 0}
                  onClick={() => {
                    playClickSound();
                    setSellShares(targetShares);
                  }}
                  className={`h-9 rounded-xl border text-[13px] font-semibold tabular-nums transition disabled:opacity-40 ${
                    isSelected
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                      : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {orderType === "limit" && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-[13px] tabular-nums">
          <span className="text-[var(--muted)]">Limit price</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setLimitCents((c) => Math.max(1, c - 1)); }}
              className="h-8 w-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
            >
              −
            </button>
            <span className="w-10 text-center font-semibold text-[var(--ink)]">{limitCents}¢</span>
            <button
              type="button"
              onClick={() => { setLimitCents((c) => Math.min(99, c + 1)); }}
              className="h-8 w-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
            >
              +
            </button>
          </div>
        </div>
      )}

      {/* Row 4: Crystal-Clear Buy vs. Sell Summary */}
      <div className="space-y-2 rounded-xl bg-[var(--surface-2)] p-3 text-[13px] tabular-nums">
        {tradeSide === "buy" ? (
          <>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--muted)]">Pay</span>
              <span className="font-semibold text-[var(--ink)]">
                {payToken === "SOL"
                  ? `${(stakeUsd / solPriceUsd).toFixed(3)} SOL ($${stakeUsd.toFixed(2)})`
                  : `$${stakeUsd.toFixed(2)} USDC`}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--muted)]">Receive</span>
              <span className="font-semibold text-[var(--ink)]">
                {estShares.toFixed(1)} {outcomeLabel} shares
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--muted)]">Pays if right</span>
              <span className="whitespace-nowrap font-semibold text-[var(--yes-ink)]">
                ${estShares.toFixed(2)}{" "}
                <span className="text-[12px] font-medium opacity-80">(+${estProfit.toFixed(2)})</span>
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--muted)]">Sell</span>
              <span className="font-semibold text-[var(--ink)]">
                {sellShares.toFixed(1)} {outcomeLabel} shares
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--muted)]">Est. Proceeds (@ {activeCents}¢)</span>
              <span className="whitespace-nowrap font-semibold text-[var(--yes-ink)]">
                ${proceedsUsd.toFixed(2)} USDC
              </span>
            </div>
          </>
        )}
        <div className="flex items-center justify-between text-[12px] text-[var(--muted)]">
          <span>Routed via</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
            {venue === "world" ? (
              <>
                <WorldIcon size={14} /> World
              </>
            ) : venue === "polymarket" ? (
              <>
                <PolymarketIcon size={14} /> Polymarket
              </>
            ) : (
              <>
                <Zap className="h-3.5 w-3.5 text-[var(--gold)]" /> SPARTA
              </>
            )}
          </span>
        </div>
      </div>

      {/* Row 5: Primary Instant Action */}
      <button
        type="button"
        disabled={isDisabled}
        onClick={handlePlaceOrder}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-2)] text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Zap className="h-4 w-4" />
        {ctaLabel}
      </button>
    </section>
  );
}
