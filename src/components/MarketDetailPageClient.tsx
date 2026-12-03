"use client";

import React, { useEffect, useMemo, useState } from "react";
import { currentHandle } from "@/lib/session";
import Link from "next/link";
import { Activity, ArrowLeft, BarChart2 as BarChart3, CheckCircle as CheckCircle2, Clock, Info, Shield as ShieldCheck, Star as Sparkles, Zap } from "@/components/icons";
import { Market, Match, OrderBook } from "@/lib/types";
import { KalshiIcon, PolymarketIcon, SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";
import { computeOutcomeSignal } from "@/lib/outcome-model";
import { formatMatchScoreBadge } from "@/lib/sports-format";
import { playClickSound, playFillSound } from "@/lib/sound";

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
  const base =
    market.sparkline.length > 3 ? market.sparkline : [0.44, 0.48, 0.51, 0.55, market.yesPrice];
  const points: number[] = [];
  const count = timeframe === "1H" ? 24 : timeframe === "6H" ? 34 : timeframe === "24H" ? 44 : 54;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const idx = t * (base.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.min(base.length - 1, lo + 1);
    const frac = idx - lo;
    const interp = base[lo] * (1 - frac) + base[hi] * frac;
    const wave = Math.sin(i * 1.15 + market.yesPrice * 10) * 0.018 * (1 - t * 0.5);
    points.push(Math.max(0.04, Math.min(0.96, interp + wave)));
  }
  points[points.length - 1] = market.yesPrice;
  return points;
}

function buildInitialTape(market: Market): TapeEvent[] {
  const y = Math.round(market.yesPrice * 100);
  const n = Math.round(market.noPrice * 100);
  return [
    { id: "t1", type: "FILL", outcome: "yes", priceCents: y, sizeUsd: 250, token: "USDC", ago: "6s" },
    { id: "t2", type: "FILL", outcome: "no", priceCents: n, sizeUsd: 110, token: "SOL", ago: "19s" },
    { id: "t3", type: "BID", outcome: "yes", priceCents: Math.max(1, y - 1), sizeUsd: 1400, token: "USDC", ago: "34s" },
    { id: "t4", type: "FILL", outcome: "yes", priceCents: y, sizeUsd: 75, token: "USDC", ago: "52s" },
    { id: "t5", type: "ASK", outcome: "no", priceCents: Math.min(99, n + 1), sizeUsd: 890, token: "USDC", ago: "1m" },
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

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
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
  const [market, setMarket] = useState<Market>(initialMarket);
  const [timeframe, setTimeframe] = useState<"1H" | "6H" | "24H" | "ALL">("6H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [tradeSide, setTradeSide] = useState<"buy" | "sell">("buy");
  const [outcome, setOutcome] = useState<"yes" | "no">("yes");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [limitCents, setLimitCents] = useState<number>(Math.round(initialMarket.yesPrice * 100));
  const [payToken, setPayToken] = useState<"USDC" | "SOL">("USDC");
  const [stakeUsd, setStakeUsd] = useState<number>(25);
  const [submitting, setSubmitting] = useState(false);
  const [tape, setTape] = useState<TapeEvent[]>(() => buildInitialTape(initialMarket));
  const [toast, setToast] = useState<string | null>(null);
  const [intelTab, setIntelTab] = useState<"book" | "match" | "flow" | "rules">(
    match ? "match" : "book"
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const yesSeries = useMemo(() => buildSeries(market, timeframe), [market, timeframe]);
  const noSeries = useMemo(() => yesSeries.map((v) => Math.max(0.01, Math.min(0.99, 1 - v))), [yesSeries]);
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

  // Polymarket-Style Pro Dual-Line Chart Geometry (Right-axis 0%–100% + Volume Bars)
  const W = 700;
  const H = 264;
  const PAD_L = 12;
  const PAD_R = 44;
  const PAD_T = 22;
  const PAD_B = 34;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const mapX = (i: number) => PAD_L + (i / (yesSeries.length - 1)) * plotW;
  const mapY = (v: number) => PAD_T + (1 - v) * plotH;

  const yesCoords = yesSeries.map((v, i) => ({ x: mapX(i), y: mapY(v), v }));
  const noCoords = noSeries.map((v, i) => ({ x: mapX(i), y: mapY(v), v }));

  const yesPath = buildSmoothPath(yesCoords);
  const noPath = buildSmoothPath(noCoords);
  const yesArea = `${yesPath} L ${yesCoords[yesCoords.length - 1].x.toFixed(1)} ${H - PAD_B} L ${yesCoords[0].x.toFixed(1)} ${H - PAD_B} Z`;
  const noArea = `${noPath} L ${noCoords[noCoords.length - 1].x.toFixed(1)} ${H - PAD_B} L ${noCoords[0].x.toFixed(1)} ${H - PAD_B} Z`;

  const idx = hoverIdx !== null ? hoverIdx : yesCoords.length - 1;
  const activeYes = yesCoords[idx];
  const activeNo = noCoords[idx];

  const scrubChart = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((relX - PAD_L) / plotW) * (yesSeries.length - 1));
    setHoverIdx(Math.max(0, Math.min(yesSeries.length - 1, i)));
  };

  const maxDepth = Math.max(
    ...orderBook.bids.map((b) => b.size),
    ...orderBook.asks.map((a) => a.size),
    1
  );

  const handlePlaceOrder = async () => {
    setSubmitting(true);
    const idemKey = `sparta_mkt_${market.id}_${tradeSide}_${outcome}_${Date.now()}`;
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
      playFillSound();
      const filledCents = Math.round(data.averagePrice * 100);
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
          ago: "Now",
        },
        ...prev.slice(0, 7),
      ]);
      setToast(
        `${tradeSide === "buy" ? "Bought" : "Sold"} ${outcome.toUpperCase()} @ ${filledCents}¢ · ${Number(data.shares).toFixed(1)} shares`
      );
      setTimeout(() => setToast(null), 3200);
    } catch {
      setToast("Order could not fill");
      setTimeout(() => setToast(null), 2800);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] space-y-4 pb-24 lg:pb-12">
      {/* Compact Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/app"
            prefetch
            onClick={() => playClickSound()}
            className="gloss-surface inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--ink)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="truncate text-xs font-bold text-[var(--muted)]">{market.league}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-[var(--yes)]">
          <WorldIcon size={16} />
          <span className="hidden sm:inline">Live Liquidity</span>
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
                  <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--no-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--live)] tabular-nums">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
                    LIVE {match.clock}
                  </span>
                )}
                <span className="truncate text-[11px] font-bold text-[var(--muted)]">
                  {market.league}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3 whitespace-nowrap text-[11px] font-bold text-[var(--muted)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[var(--accent)]" />
                  {formatCountdown(market.closeAt, nowMs)}
                </span>
                <span>${(market.volume24h / 1000).toFixed(1)}k Vol</span>
              </div>
            </div>

            {match && (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
                <ClubBadge
                  code={match.home.abbr}
                  name={match.home.shortName || match.home.name}
                  sport={match.sport}
                  size={20}
                />
                <span className="shrink-0 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-0.5 text-sm font-extrabold text-[var(--ink)] tabular-nums">
                  {formatMatchScoreBadge(match)}
                </span>
                <ClubBadge
                  code={match.away.abbr}
                  name={match.away.shortName || match.away.name}
                  sport={match.sport}
                  size={20}
                />
              </div>
            )}

            <h1 className="mt-3 text-xl leading-snug font-extrabold tracking-[-0.02em] text-[var(--ink)] sm:text-2xl">
              {market.question}
            </h1>

            {/* Crowd Probability Bar */}
            <div className="mt-3.5 flex items-center gap-3 tabular-nums">
              <span className="text-xs font-extrabold text-[var(--yes)]">YES {yesPct}%</span>
              <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-[var(--no-soft)]">
                <div
                  className="h-full rounded-l-full bg-[var(--yes)] transition-all duration-500"
                  style={{ width: `${yesPct}%` }}
                />
              </div>
              <span className="text-xs font-extrabold text-[var(--no)]">NO {noPct}%</span>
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
              yesPct={yesPct}
              noPct={noPct}
              estShares={estShares}
              estProfit={estProfit}
              submitting={submitting}
              handlePlaceOrder={handlePlaceOrder}
            />
          </div>

          {/* 3. PRO DUAL-LINE INTERACTIVE CHART (Smooth Bezier + Volume Bars + Touch/Mouse Scrub) */}
          <section className="gloss-card squircle-lg p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <div className="flex items-center gap-2 rounded-xl border border-[var(--yes)]/25 bg-[var(--yes-soft)] px-3 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--yes)]" />
                  <span className="text-xs font-extrabold text-[var(--yes)]">
                    YES {Math.round(activeYes.v * 100)}¢
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[var(--no)]/25 bg-[var(--no-soft)] px-3 py-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--no)]" />
                  <span className="text-xs font-extrabold text-[var(--no)]">
                    NO {Math.round(activeNo.v * 100)}¢
                  </span>
                </div>
                <span className="text-[11px] font-bold text-[var(--muted)]">
                  {hoverIdx !== null ? "Scrubbing history" : "Live odds"}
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
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="h-64 w-full cursor-crosshair select-none"
                onMouseLeave={() => setHoverIdx(null)}
                onMouseMove={(e) => scrubChart(e.clientX, e.currentTarget)}
                onTouchStart={(e) => {
                  if (e.touches[0]) scrubChart(e.touches[0].clientX, e.currentTarget);
                }}
                onTouchMove={(e) => {
                  if (e.touches[0]) scrubChart(e.touches[0].clientX, e.currentTarget);
                }}
                onTouchEnd={() => setHoverIdx(null)}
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

                {/* Subtle Bottom Activity Volume Bars */}
                {yesCoords.map((pt, i) => {
                  const barH = 6 + ((Math.sin(i * 2.1 + 1.4) + 1) * 0.5) * 18;
                  return (
                    <rect
                      key={i}
                      x={pt.x - 2.5}
                      y={H - PAD_B - barH}
                      width="5"
                      height={barH}
                      rx="2"
                      fill="var(--accent)"
                      opacity={hoverIdx === i ? "0.45" : "0.1"}
                    />
                  );
                })}

                {/* Layered Area Fills + Smooth Dual Curves */}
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
            </div>
          </section>

          {/* 4. TABBED MARKET INTELLIGENCE PANEL (Zero Vertical Scroll Bloat!) */}
          <section className="gloss-card squircle-lg p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] pb-3">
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
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    intelTab === t.id
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab: Live Match Details */}
            {intelTab === "match" && match && (
              <div className="mt-4 space-y-4">
                {match.stats && (
                  <div className="grid grid-cols-3 gap-2.5 text-center text-xs tabular-nums">
                    <div className="gloss-surface squircle-sm p-3">
                      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Possession</div>
                      <div className="mt-1 font-extrabold text-[var(--ink)]">
                        {match.stats.homePossession ?? 54}% · {match.stats.awayPossession ?? 46}%
                      </div>
                    </div>
                    <div className="gloss-surface squircle-sm p-3">
                      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Expected Goals</div>
                      <div className="mt-1 font-extrabold text-[var(--ink)]">
                        {(match.stats.homeXg ?? 2.14).toFixed(2)} · {(match.stats.awayXg ?? 1.18).toFixed(2)}
                      </div>
                    </div>
                    <div className="gloss-surface squircle-sm p-3">
                      <div className="text-[10px] font-bold uppercase text-[var(--muted)]">On Target</div>
                      <div className="mt-1 font-extrabold text-[var(--ink)]">
                        {match.stats.homeShotsOnTarget ?? 7} · {match.stats.awayShotsOnTarget ?? 3}
                      </div>
                    </div>
                  </div>
                )}

                {match.events.length > 0 && (
                  <div className="space-y-1.5">
                    {match.events.slice(0, 5).map((ev) => (
                      <div
                        key={ev.id}
                        className="gloss-surface squircle-sm flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="font-bold text-[var(--ink)]">
                          <span className="mr-2 text-[var(--accent)] tabular-nums">{ev.minute}</span>
                          {ev.headline}
                        </span>
                        {ev.impactBps && (
                          <span className="font-extrabold text-[var(--yes)] tabular-nums">
                            +{(ev.impactBps / 100).toFixed(1)}¢
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab: Order Book */}
            {intelTab === "book" && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Live Liquidity Depth
                  </span>
                  <span className="tabular-nums">Spread {(orderBook.spreadBps / 100).toFixed(1)}¢</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    {orderBook.bids.slice(0, 4).map((b, i) => (
                      <div key={i} className="relative flex justify-between overflow-hidden rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold tabular-nums">
                        <div className="absolute inset-y-0 left-0 bg-[var(--yes-soft)]" style={{ width: `${Math.min(100, (b.size / maxDepth) * 100)}%` }} />
                        <span className="relative text-[var(--yes)]">YES {Math.round(b.price * 100)}¢</span>
                        <span className="relative text-[var(--ink)]">${b.size.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {orderBook.asks.slice(0, 4).map((a, i) => (
                      <div key={i} className="relative flex justify-between overflow-hidden rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-bold tabular-nums">
                        <div className="absolute inset-y-0 left-0 bg-[var(--no-soft)]" style={{ width: `${Math.min(100, (a.size / maxDepth) * 100)}%` }} />
                        <span className="relative text-[var(--no)]">NO {Math.round(a.price * 100)}¢</span>
                        <span className="relative text-[var(--ink)]">${a.size.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Live Flow */}
            {intelTab === "flow" && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="h-3.5 w-3.5 text-[var(--yes)]" />
                    Recent Fills
                  </span>
                  <span className="text-[var(--yes)]">Real-Time</span>
                </div>
                {tape.slice(0, 6).map((ev) => (
                  <div key={ev.id} className="gloss-surface squircle-sm flex items-center justify-between px-3 py-2 text-xs tabular-nums">
                    <span className={ev.outcome === "yes" ? "font-extrabold text-[var(--yes)]" : "font-extrabold text-[var(--no)]"}>
                      {ev.type} {ev.outcome.toUpperCase()} {ev.priceCents}¢
                    </span>
                    <span className="font-bold text-[var(--ink)]">
                      {ev.token === "SOL" ? `${(ev.sizeUsd / SOL_PRICE_USD).toFixed(2)} SOL` : `$${ev.sizeUsd}`}
                    </span>
                    <span className="text-[10px] font-bold text-[var(--muted)]">{ev.ago}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Tab: Outcome Edge & Resolution Rules */}
            {intelTab === "rules" && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-extrabold text-[var(--accent)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Model Outcome Edge
                  </span>
                  <span className="tabular-nums">
                    {Math.round(signal.modelYesProb * 100)}% YES (+{signal.edgePct}%)
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-2)]">{signal.summary}</p>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--ink-2)]">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>{market.resolutionRule}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-[var(--yes)]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Settlement: {market.resolutionSource}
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
            yesPct={yesPct}
            noPct={noPct}
            estShares={estShares}
            estProfit={estProfit}
            submitting={submitting}
            handlePlaceOrder={handlePlaceOrder}
          />
        </aside>
      </div>

      {toast && (
        <div className="animate-fill-pop fixed right-4 bottom-6 z-50">
          <div className="gloss-card squircle-md flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--yes)]" />
            {toast}
          </div>
        </div>
      )}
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
  yesPct,
  noPct,
  estShares,
  estProfit,
  submitting,
  handlePlaceOrder,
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
  yesPct: number;
  noPct: number;
  estShares: number;
  estProfit: number;
  submitting: boolean;
  handlePlaceOrder: () => void;
}) {
  return (
    <section className="gloss-card squircle-lg space-y-4 p-4 sm:p-5">
      {/* Row 1: Buy/Sell + Market/Limit */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-xs font-extrabold">
          {(["buy", "sell"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                playClickSound();
                setTradeSide(s);
              }}
              className={`rounded-lg px-3.5 py-1.5 uppercase tracking-wide transition ${
                tradeSide === s ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="flex rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-[11px] font-extrabold">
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
                orderType === tp ? "bg-[var(--accent)] text-white" : "text-[var(--muted)]"
              }`}
            >
              {tp}
            </button>
          ))}
        </div>
      </div>

      {/* Row 2: Strict YES / NO Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setOutcome("yes");
            setLimitCents(yesPct);
          }}
          className={`squircle-sm flex items-center justify-between border px-3.5 py-3 text-sm font-extrabold tabular-nums transition ${
            outcome === "yes"
              ? "border-[var(--yes)] bg-[var(--yes)] text-white shadow-md"
              : "border-[var(--yes)]/25 bg-[var(--yes-soft)] text-[var(--yes)]"
          }`}
        >
          <span>YES</span>
          <span className="text-base">{yesPct}¢</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setOutcome("no");
            setLimitCents(noPct);
          }}
          className={`squircle-sm flex items-center justify-between border px-3.5 py-3 text-sm font-extrabold tabular-nums transition ${
            outcome === "no"
              ? "border-[var(--no)] bg-[var(--no)] text-white shadow-md"
              : "border-[var(--no)]/25 bg-[var(--no-soft)] text-[var(--no)]"
          }`}
        >
          <span>NO</span>
          <span className="text-base">{noPct}¢</span>
        </button>
      </div>

      {/* Row 3: Token + Stake Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-bold text-[var(--muted)]">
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
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold transition ${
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

        <div className="grid grid-cols-4 gap-1.5">
          {[10, 25, 50, 100].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => {
                playClickSound();
                setStakeUsd(amt);
              }}
              className={`rounded-xl border py-2 text-xs font-extrabold tabular-nums transition ${
                stakeUsd === amt
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              ${amt}
            </button>
          ))}
        </div>

        {orderType === "limit" && (
          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs font-bold tabular-nums">
            <span className="text-[var(--muted)]">Limit Price</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLimitCents((c) => Math.max(1, c - 1))}
                className="h-6 w-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
              >
                −
              </button>
              <span className="w-9 text-center font-extrabold text-[var(--accent)]">{limitCents}¢</span>
              <button
                type="button"
                onClick={() => setLimitCents((c) => Math.min(99, c + 1))}
                className="h-6 w-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]"
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Row 4: Clean Summary */}
      <div className="space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs tabular-nums">
        <div className="flex justify-between">
          <span className="text-[var(--muted)]">Est. Shares</span>
          <span className="font-extrabold text-[var(--ink)]">{estShares.toFixed(1)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--muted)]">
            {tradeSide === "buy" ? "Max Payout" : "Est. Proceeds"}
          </span>
          <span className="font-extrabold text-[var(--yes)]">
            ${estShares.toFixed(2)}{" "}
            {tradeSide === "buy" && (
              <span className="text-[11px] opacity-80">(+${estProfit.toFixed(2)})</span>
            )}
          </span>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--muted)]">
          <span>Routing</span>
          <span className="inline-flex items-center gap-2">
            <WorldIcon size={14} />
            <PolymarketIcon size={14} className="opacity-50" />
            <KalshiIcon size={14} className="opacity-50" />
          </span>
        </div>
      </div>

      {/* Row 5: Primary Instant Action */}
      <button
        type="button"
        disabled={submitting}
        onClick={handlePlaceOrder}
        className="gloss-cta flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-extrabold disabled:opacity-50"
      >
        <Zap className="h-4 w-4" />
        {submitting
          ? "Filling..."
          : `${tradeSide === "buy" ? "Buy" : "Sell"} ${outcome.toUpperCase()} · ${
              payToken === "SOL" ? `${(stakeUsd / SOL_PRICE_USD).toFixed(3)} SOL` : `$${stakeUsd}`
            }`}
      </button>
    </section>
  );
}
