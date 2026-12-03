"use client";

import React, { useEffect, useMemo, useState } from "react";
import { currentHandle } from "@/lib/session";
import Link from "next/link";
import { Activity, ArrowLeft, BarChart2, CheckCircle, Clock, Flame, Info, Moon, Shield, Star, Sun, TrendingUp, Zap } from "@/components/icons";
import { Market, Match, OrderBook } from "@/lib/types";
import { SpartaLogo } from "./SpartaLogo";
import { KalshiIcon, PolymarketIcon, SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";
import { computeOutcomeSignal } from "@/lib/outcome-model";

interface TapeEvent {
  id: string;
  type: "FILL" | "BID" | "ASK";
  outcome: "yes" | "no";
  priceCents: number;
  sizeUsd: number;
  token: "USDC" | "SOL";
  ago: string;
}

const SOL_PRICE_USD = 185;

function buildSeries(market: Market, timeframe: "1H" | "6H" | "24H" | "ALL"): number[] {
  const base = market.sparkline.length > 3 ? market.sparkline : [0.44, 0.48, 0.51, 0.55, market.yesPrice];
  const points: number[] = [];
  const mult = timeframe === "1H" ? 18 : timeframe === "6H" ? 26 : timeframe === "24H" ? 36 : 48;
  for (let i = 0; i < mult; i++) {
    const t = i / (mult - 1);
    const idx = t * (base.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.min(base.length - 1, lo + 1);
    const frac = idx - lo;
    const interp = base[lo] * (1 - frac) + base[hi] * frac;
    const wave = Math.sin(i * 1.15 + market.yesPrice * 10) * 0.012 * (1 - t * 0.6);
    points.push(Math.max(0.03, Math.min(0.97, interp + wave)));
  }
  points[points.length - 1] = market.yesPrice;
  return points;
}

function buildInitialTape(market: Market): TapeEvent[] {
  const y = Math.round(market.yesPrice * 100);
  const n = Math.round(market.noPrice * 100);
  return [
    { id: "t1", type: "FILL", outcome: "yes", priceCents: y, sizeUsd: 250, token: "USDC", ago: "6s ago" },
    { id: "t2", type: "FILL", outcome: "no", priceCents: n, sizeUsd: 110, token: "SOL", ago: "19s ago" },
    { id: "t3", type: "BID", outcome: "yes", priceCents: Math.max(1, y - 1), sizeUsd: 1400, token: "USDC", ago: "34s ago" },
    { id: "t4", type: "FILL", outcome: "yes", priceCents: y, sizeUsd: 75, token: "USDC", ago: "52s ago" },
    { id: "t5", type: "ASK", outcome: "no", priceCents: Math.min(99, n + 1), sizeUsd: 890, token: "USDC", ago: "1m ago" },
    { id: "t6", type: "FILL", outcome: "yes", priceCents: Math.max(1, y - 2), sizeUsd: 520, token: "SOL", ago: "2m ago" },
  ];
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

export function MarketDetailPageClient({
  market: initialMarket,
  match,
  orderBook,
}: {
  market: Market;
  match?: Match;
  orderBook: OrderBook;
}) {
  const [dark, setDark] = useState(false);
  const [market, setMarket] = useState<Market>(initialMarket);
  const [timeframe, setTimeframe] = useState<"1H" | "6H" | "24H" | "ALL">("6H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<"yes" | "no">("yes");
  const [tradeSide, setTradeSide] = useState<"buy" | "sell">("buy");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [limitCents, setLimitCents] = useState<number>(Math.round(initialMarket.yesPrice * 100));
  const [payToken, setPayToken] = useState<"USDC" | "SOL">("USDC");
  const [stakeUsd, setStakeUsd] = useState<number>(25);
  const [submitting, setSubmitting] = useState(false);
  const [tape, setTape] = useState<TapeEvent[]>(() => buildInitialTape(initialMarket));
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("sparta_theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
  };

  const series = useMemo(() => buildSeries(market, timeframe), [market, timeframe]);
  const signal = useMemo(() => computeOutcomeSignal(market), [market]);
  const yesPct = Math.round(market.yesPrice * 100);
  const noPct = Math.round(market.noPrice * 100);

  const activePrice =
    orderType === "limit"
      ? Math.max(0.01, Math.min(0.99, limitCents / 100))
      : outcome === "yes"
        ? market.yesPrice
        : market.noPrice;
  const estShares = activePrice > 0 ? stakeUsd / activePrice : 0;
  const estProfit = Math.max(0, estShares - stakeUsd);

  // SVG Chart Geometry
  const W = 720;
  const H = 220;
  const PAD = 18;
  const minV = Math.max(0.01, Math.min(...series) - 0.05);
  const maxV = Math.min(0.99, Math.max(...series) + 0.05);
  const span = Math.max(0.08, maxV - minV);

  const coords = series.map((v, i) => {
    const x = PAD + (i / (series.length - 1)) * (W - PAD * 2);
    const y = H - PAD - ((v - minV) / span) * (H - PAD * 2);
    return { x, y, v };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H} L ${coords[0].x.toFixed(1)} ${H} Z`;
  const activeCoord = hoverIdx !== null ? coords[hoverIdx] : coords[coords.length - 1];

  const maxDepth = Math.max(
    ...orderBook.bids.map((b) => b.size),
    ...orderBook.asks.map((a) => a.size),
    1
  );

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    const idemKey = `sparta_mkt_${market.id}_${outcome}_${Date.now()}`;
    try {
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
          amountUsd: stakeUsd,
          maxSlippageBps: 100,
          mode: "simulation",
          traderHandle: currentHandle(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");
      const filledCents = Math.round(data.averagePrice * 100);
      setMarket((prev) => ({
        ...prev,
        yesPrice: outcome === "yes" ? Math.min(0.98, prev.yesPrice + 0.01) : Math.max(0.02, prev.yesPrice - 0.01),
        noPrice: outcome === "no" ? Math.min(0.98, prev.noPrice + 0.01) : Math.max(0.02, prev.noPrice - 0.01),
        volume24h: prev.volume24h + stakeUsd,
      }));
      setTape((prev) => [
        {
          id: `live_${Date.now()}`,
          type: "FILL",
          outcome,
          priceCents: filledCents,
          sizeUsd: stakeUsd,
          token: payToken,
          ago: "Just now",
        },
        ...prev.slice(0, 9),
      ]);
      setToast(
        `Instant Fill · ${outcome.toUpperCase()} @ ${filledCents}¢ · ${Number(data.shares).toFixed(1)} shares`
      );
      setTimeout(() => setToast(null), 3500);
    } catch {
      setToast("Order could not fill — try again");
      setTimeout(() => setToast(null), 3000);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-24 lg:pb-12">
      {/* Inline Sticky Market Header (Persistent Left Sidebar stays mounted!) */}
      <div className="gloss-card squircle-md sticky top-16 z-30 flex items-center justify-between px-3.5 py-2.5 lg:top-5">
        <div className="flex items-center gap-3">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="truncate text-xs font-bold text-[var(--muted)]">{market.league}</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--yes)]">
          <WorldIcon size={13} /> World.xyz · Live
        </span>
      </div>

      <div className="flex flex-col items-start gap-6 xl:flex-row">
        {/* LEFT MAIN ANALYTICS COLUMN */}
        <div className="min-w-0 flex-1 space-y-5 w-full">
          {/* Market Hero Header + Timing & Resolution */}
          <section className="gloss-card squircle-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {match?.status === "live" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--no-soft)] px-2.5 py-1 text-xs font-bold text-[var(--live)] tabular-nums">
                    <span className="live-dot h-2 w-2 rounded-full bg-[var(--live)]" />
                    LIVE · {match.clock}
                  </span>
                ) : (
                  <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs font-bold text-[var(--ink-2)]">
                    {market.league}
                  </span>
                )}
                {match && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs font-extrabold text-[var(--ink)] tabular-nums">
                    <ClubBadge code={match.home.abbr} size={18} />
                    <span>
                      {match.home.score !== null ? `${match.home.score} – ${match.away.score}` : "vs"}
                    </span>
                    <ClubBadge code={match.away.abbr} size={18} />
                  </span>
                )}
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-xs font-bold text-[var(--yes)]">
                <WorldIcon size={14} />
                World.xyz · Live
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              {market.question}
            </h1>

            {/* Timing, Volume & Expected Resolution Strip */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="gloss-surface squircle-sm p-3">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <Clock className="h-3 w-3 text-[var(--accent)]" />
                  Expected Close
                </div>
                <div className="mt-1 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                  {formatCountdown(market.closeAt, nowMs)}
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  24h Volume
                </div>
                <div className="mt-1 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                  ${(market.volume24h / 1000).toFixed(1)}k
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Liquidity Depth
                </div>
                <div className="mt-1 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                  ${(market.liquidity / 1000).toFixed(1)}k
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Resolution Oracle
                </div>
                <div className="mt-1 truncate text-xs font-bold text-[var(--yes)]">
                  ✓ {market.resolutionSource.split("·")[0].trim()}
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Price Chart */}
          <section className="gloss-card squircle-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  <TrendingUp className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Live Probability Chart
                </div>
                <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
                  <span className="text-3xl font-extrabold text-[var(--ink)]">
                    {Math.round(activeCoord.v * 100)}¢
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      market.priceChange24h >= 0 ? "text-[var(--yes)]" : "text-[var(--no)]"
                    }`}
                  >
                    {market.priceChange24h >= 0 ? "+" : ""}
                    {Math.round(market.priceChange24h * 100)}¢ today
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-1">
                {(["1H", "6H", "24H", "ALL"] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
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

            <div className="mt-4 overflow-hidden">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="h-56 w-full cursor-crosshair select-none"
                onMouseLeave={() => setHoverIdx(null)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * W;
                  const idx = Math.round(((relX - PAD) / (W - PAD * 2)) * (series.length - 1));
                  setHoverIdx(Math.max(0, Math.min(series.length - 1, idx)));
                }}
              >
                <defs>
                  <linearGradient id="mktAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((pct) => (
                  <line
                    key={pct}
                    x1={PAD}
                    x2={W - PAD}
                    y1={H * pct}
                    y2={H * pct}
                    stroke="var(--border)"
                    strokeDasharray="4 4"
                  />
                ))}
                <path d={areaPath} fill="url(#mktAreaGrad)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-chart-draw"
                />
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={PAD}
                  y2={H - PAD}
                  stroke="var(--accent)"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="5.5"
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          </section>

          {/* Statistical Outcome Bias & Edge Signal */}
          <section className="gloss-card squircle-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                <Star className="h-4 w-4" />
                Statistical Outcome Bias &amp; Edge Model
              </div>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent)] tabular-nums">
                {signal.confidence} Confidence · n={signal.historicalSample}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="gloss-surface squircle-sm p-3.5">
                <div className="text-[11px] font-semibold text-[var(--muted)]">Crowd Implied</div>
                <div className="mt-1 text-xl font-extrabold text-[var(--ink)] tabular-nums">
                  {yesPct}% YES
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3.5">
                <div className="text-[11px] font-semibold text-[var(--muted)]">
                  Historical Model Rating
                </div>
                <div className="mt-1 text-xl font-extrabold text-[var(--accent)] tabular-nums">
                  {Math.round(signal.modelYesProb * 100)}% YES
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3.5">
                <div className="text-[11px] font-semibold text-[var(--muted)]">
                  Detected Edge Bias
                </div>
                <div
                  className={`mt-1 text-xl font-extrabold tabular-nums ${
                    signal.recommendedSide === "yes" ? "text-[var(--yes)]" : "text-[var(--no)]"
                  }`}
                >
                  +{signal.edgePct}% {signal.recommendedSide.toUpperCase()}
                </div>
              </div>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-[var(--ink-2)]">
              {signal.summary}
            </p>
          </section>

          {/* Order Book Depth + Live Order Book Event Flow */}
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Order Book Depth */}
            <div className="gloss-card squircle-lg p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  <BarChart2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                  Order Book Depth
                </span>
                <span className="text-[11px] font-bold text-[var(--muted)] tabular-nums">
                  Spread {(orderBook.spreadBps / 100).toFixed(1)}¢
                </span>
              </div>

              <div className="mt-3.5 space-y-1.5">
                <div className="flex justify-between text-[10px] font-bold uppercase text-[var(--muted)]">
                  <span>YES Bids</span>
                  <span>Size (USD)</span>
                </div>
                {orderBook.bids.slice(0, 5).map((b, i) => (
                  <div
                    key={i}
                    className="relative flex items-center justify-between overflow-hidden rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-[var(--yes-soft)]"
                      style={{ width: `${Math.min(100, (b.size / maxDepth) * 100)}%` }}
                    />
                    <span className="relative text-[var(--yes)]">{Math.round(b.price * 100)}¢</span>
                    <span className="relative text-[var(--ink)]">${b.size.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between text-[10px] font-bold uppercase text-[var(--muted)]">
                  <span>NO Asks</span>
                  <span>Size (USD)</span>
                </div>
                {orderBook.asks.slice(0, 5).map((a, i) => (
                  <div
                    key={i}
                    className="relative flex items-center justify-between overflow-hidden rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-[var(--no-soft)]"
                      style={{ width: `${Math.min(100, (a.size / maxDepth) * 100)}%` }}
                    />
                    <span className="relative text-[var(--no)]">{Math.round(a.price * 100)}¢</span>
                    <span className="relative text-[var(--ink)]">${a.size.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Order Book Events & Flow Tape */}
            <div className="gloss-card squircle-lg p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  <Activity className="h-3.5 w-3.5 text-[var(--yes)]" />
                  Order Book Events
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--yes)]">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                  LIVE FLOW
                </span>
              </div>

              <div className="mt-3.5 space-y-2">
                {tape.map((ev) => (
                  <div
                    key={ev.id}
                    className="gloss-surface squircle-sm flex items-center justify-between px-3 py-2 text-xs tabular-nums"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                          ev.outcome === "yes"
                            ? "bg-[var(--yes-soft)] text-[var(--yes)]"
                            : "bg-[var(--no-soft)] text-[var(--no)]"
                        }`}
                      >
                        {ev.type} {ev.outcome.toUpperCase()}
                      </span>
                      <span className="font-bold text-[var(--ink)]">{ev.priceCents}¢</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-[var(--ink-2)]">
                        {ev.token === "SOL"
                          ? `${(ev.sizeUsd / SOL_PRICE_USD).toFixed(2)} SOL`
                          : `$${ev.sizeUsd}`}
                      </span>
                      <span className="text-[10px] text-[var(--muted)]">{ev.ago}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Market Summary & Resolution Rules */}
          <section className="gloss-card squircle-lg p-5 sm:p-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              <Info className="h-4 w-4 text-[var(--accent)]" />
              Market Summary &amp; Resolution Rules
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink-2)]">
              {market.resolutionRule}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                <Shield className="h-4 w-4 text-[var(--yes)]" />
                Verified Source: {market.resolutionSource}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Expected Settlement: {new Date(market.closeAt).toUTCString().slice(0, 22)} UTC
              </span>
              {market.creatorFeeBps > 0 && (
                <span className="inline-flex items-center gap-1 font-bold text-[var(--gold)]">
                  <Flame className="h-3.5 w-3.5" />
                  Creator @{market.creatorHandle} earns 0.1%
                </span>
              )}
            </div>
          </section>
        </div>

        {/* STICKY RIGHT TRADE TICKET */}
        <aside className="sticky top-20 w-full shrink-0 space-y-4 lg:w-[340px]">
          <div className="gloss-card squircle-lg p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Instant Trade Ticket
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--yes)]">
                <Zap className="h-3.5 w-3.5" /> 1-Click Fill
              </span>
            </div>

            {/* Buy / Sell + Market / Limit Switcher */}
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex rounded-xl bg-[var(--surface-2)] p-1 text-xs font-bold">
                {(["buy", "sell"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTradeSide(s)}
                    className={`rounded-lg px-3 py-1 capitalize transition ${
                      tradeSide === s ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex rounded-xl bg-[var(--surface-2)] p-1 text-xs font-bold">
                {(["market", "limit"] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => {
                      setOrderType(tp);
                      setLimitCents(outcome === "yes" ? yesPct : noPct);
                    }}
                    className={`rounded-lg px-2.5 py-1 capitalize transition ${
                      orderType === tp
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>

            {orderType === "limit" && (
              <div className="gloss-surface squircle-sm mt-3 flex items-center justify-between px-3 py-2 text-xs font-bold">
                <span className="text-[var(--muted)]">Target Limit Price</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <button
                    type="button"
                    onClick={() => setLimitCents((c) => Math.max(1, c - 1))}
                    className="h-6 w-6 rounded-md bg-[var(--surface)] text-[var(--ink)]"
                  >
                    −
                  </button>
                  <span className="w-9 text-center text-sm font-extrabold text-[var(--accent)]">
                    {limitCents}¢
                  </span>
                  <button
                    type="button"
                    onClick={() => setLimitCents((c) => Math.min(99, c + 1))}
                    className="h-6 w-6 rounded-md bg-[var(--surface)] text-[var(--ink)]"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* Outcome Selector */}
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOutcome("yes")}
                className={`squircle-sm flex items-center justify-between px-3.5 py-3 text-sm font-extrabold tabular-nums transition ${
                  outcome === "yes"
                    ? "bg-[var(--yes)] text-white shadow-md"
                    : "bg-[var(--yes-soft)] text-[var(--yes)]"
                }`}
              >
                <span>YES</span>
                <span>{yesPct}¢</span>
              </button>
              <button
                type="button"
                onClick={() => setOutcome("no")}
                className={`squircle-sm flex items-center justify-between px-3.5 py-3 text-sm font-extrabold tabular-nums transition ${
                  outcome === "no"
                    ? "bg-[var(--no)] text-white shadow-md"
                    : "bg-[var(--no-soft)] text-[var(--no)]"
                }`}
              >
                <span>NO</span>
                <span>{noPct}¢</span>
              </button>
            </div>

            {/* Token Toggle */}
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              {(["USDC", "SOL"] as const).map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => setPayToken(tok)}
                  className={`squircle-sm flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition ${
                    payToken === tok
                      ? "bg-[var(--accent-soft)] text-[var(--ink)] ring-1 ring-[var(--accent)]/40"
                      : "bg-[var(--surface-2)] text-[var(--muted)]"
                  }`}
                >
                  {tok === "USDC" ? <UsdcIcon size={15} /> : <SolIcon size={15} />}
                  {tok}
                </button>
              ))}
            </div>

            {/* Stake Presets */}
            <div className="mt-3.5 grid grid-cols-4 gap-1.5">
              {[10, 25, 50, 100].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setStakeUsd(amt)}
                  className={`rounded-xl py-2 text-xs font-bold tabular-nums transition ${
                    stakeUsd === amt
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  ${amt}
                </button>
              ))}
            </div>

            {/* Payout Breakdown */}
            <div className="gloss-surface squircle-sm mt-4 space-y-2 p-3.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Est. Shares</span>
                <span className="font-bold text-[var(--ink)]">{estShares.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Max Payout (if wins)</span>
                <span className="font-extrabold text-[var(--yes)]">
                  ${estShares.toFixed(2)} (+${estProfit.toFixed(2)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Settlement</span>
                <span className="font-bold text-[var(--ink)]">Instant at Full-Time</span>
              </div>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handlePlaceOrder}
              className="gloss-cta mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-extrabold disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              {submitting
                ? "Filling..."
                : `Back ${outcome.toUpperCase()} · ${
                    payToken === "SOL" ? `${(stakeUsd / SOL_PRICE_USD).toFixed(3)} SOL` : `$${stakeUsd} USDC`
                  }`}
            </button>
          </div>

          {/* Partner Liquidity Venues */}
          <div className="gloss-card squircle-md p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Liquidity Routing
            </div>
            <div className="mt-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-[var(--ink)]">
                <span className="inline-flex items-center gap-2">
                  <WorldIcon size={17} /> World.xyz
                </span>
                <span className="rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] text-[var(--yes)]">
                  Active
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--muted)]">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <PolymarketIcon size={17} /> Polymarket
                </span>
                <span className="text-[10px]">Coming Soon</span>
              </div>
              <div className="flex items-center justify-between text-[var(--muted)]">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <KalshiIcon size={17} /> Kalshi
                </span>
                <span className="text-[10px]">Coming Soon</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {toast && (
        <div className="animate-fill-pop fixed bottom-6 right-4 z-50">
          <div className="gloss-card squircle-md flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <CheckCircle className="h-4 w-4 text-[var(--yes)]" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
