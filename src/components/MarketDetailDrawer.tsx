"use client";

import React, { useMemo, useState } from "react";
import { Shield as ShieldCheck, TrendingUp, X, Zap } from "@/components/icons";
import { type Market } from "@/lib/types";
import { getVenueAdapter } from "@/lib/venues";
import { computeOutcomeSignal } from "@/lib/outcome-model";
import { WorldIcon } from "./BrandIcons";
import { itemAt } from "@/lib/arrays";

interface MarketDetailDrawerProps {
  market: Market | null;
  defaultStakeLabel: string;
  onClose: () => void;
  onOneClickBet: (market: Market, outcome: "yes" | "no") => void;
}

type Timeframe = "15M" | "1H" | "24H" | "ALL";

export function MarketDetailDrawer({
  market,
  defaultStakeLabel,
  onClose,
  onOneClickBet,
}: MarketDetailDrawerProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>("24H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    if (!market) return [];
    const base = market.sparkline.length >= 4 ? market.sparkline : [0.48, 0.52, 0.55, market.yesPrice];
    const mult = timeframe === "15M" ? 0.35 : timeframe === "1H" ? 0.65 : timeframe === "24H" ? 1 : 1.3;
    const pts: Array<{ label: string; price: number; event?: string }> = [];
    const total = 18;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1);
      const srcIdx = Math.min(Math.floor(t * (base.length - 1)), base.length - 1);
      const wave = Math.sin(i * 1.1) * 0.018 * mult;
      const val =
        i === total - 1
          ? market.yesPrice
          : Math.min(0.97, Math.max(0.03, base[srcIdx] + wave));
      const label =
        timeframe === "15M"
          ? `${total - 1 - i}m ago`
          : timeframe === "1H"
            ? `${(total - 1 - i) * 3}m ago`
            : `${total - 1 - i}h ago`;
      const event =
        i === 12
          ? "Sharp move · Live goal / play"
          : i === 6
            ? "Large order filled"
            : undefined;
      pts.push({ label: i === total - 1 ? "Now" : label, price: Number(val.toFixed(3)), event });
    }
    return pts;
  }, [market, timeframe]);

  const book = useMemo(() => {
    if (!market) return null;
    return getVenueAdapter(market.venue).getOrderBook(market);
  }, [market]);

  const signal = useMemo(() => (market ? computeOutcomeSignal(market) : null), [market]);

  if (!market || !book) return null;

  const w = 440;
  const h = 170;
  const pad = 12;
  const minP = Math.max(0.02, Math.min(...series.map((s) => s.price)) - 0.06);
  const maxP = Math.min(0.98, Math.max(...series.map((s) => s.price)) + 0.06);
  const range = Math.max(maxP - minP, 0.05);

  const coords = series.map((pt, i) => ({
    x: pad + (i / (series.length - 1)) * (w - pad * 2),
    y: h - pad - ((pt.price - minP) / range) * (h - pad * 2),
    ...pt,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${(w - pad).toFixed(1)} ${h - pad} L ${pad} ${h - pad} Z`;

  const activePoint = itemAt(coords, hoverIdx ?? coords.length - 1);
  // The series always has points when there is a market; this keeps an empty one from crashing.
  if (!activePoint) return null;
  const maxBookSize = Math.max(
    ...book.bids.map((b) => b.size),
    ...book.asks.map((a) => a.size),
    1
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-xl overflow-y-auto bg-[var(--bg)] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--muted)]">
              <span>{market.league}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
                <WorldIcon size={12} className="text-[var(--yes-ink)]" />
                {market.venue === "world" ? "World" : "Creator Market"}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-extrabold leading-snug text-[var(--ink)]">
              {market.question}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            aria-label="Close market details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Monochrome + Accent Interactive Price Chart */}
        <div className="gloss-card squircle-lg mt-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-3xl font-extrabold text-[var(--ink)]">
                  {Math.round(activePoint.price * 100)}¢
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[var(--yes-ink)]">
                  <TrendingUp className="h-3.5 w-3.5" />
                  YES implied · {activePoint.label}
                </span>
              </div>
              {activePoint.event && (
                <div className="mt-0.5 text-[11px] font-semibold text-[var(--accent)]">
                  ● {activePoint.event}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-1">
              {(["15M", "1H", "24H", "ALL"] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  onClick={() => { setTimeframe(tf); }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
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

          <div className="mt-3 w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${w} ${h}`}
              className="h-44 w-full select-none"
              onMouseLeave={() => { setHoverIdx(null); }}
            >
              <defs>
                <linearGradient id="spartaChartFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Subtle monochrome horizontal guide lines */}
              {[0.25, 0.5, 0.75].map((r) => (
                <line
                  key={r}
                  x1={pad}
                  x2={w - pad}
                  y1={pad + r * (h - pad * 2)}
                  y2={pad + r * (h - pad * 2)}
                  stroke="var(--border)"
                  strokeDasharray="3 4"
                />
              ))}

              {/* Area fill */}
              <path d={areaPath} fill="url(#spartaChartFill)" />

              {/* Animated main line */}
              <path
                d={linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-chart-draw"
              />

              {/* Sharp event dots */}
              {coords.map((c, i) =>
                c.event ? (
                  <circle
                    key={i}
                    cx={c.x}
                    cy={c.y}
                    r="4"
                    fill="var(--surface)"
                    stroke="var(--yes)"
                    strokeWidth="2"
                  />
                ) : null
              )}

              {/* Hover crosshair & dot */}
              {(
                <>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={pad}
                    y2={h - pad}
                    stroke="var(--muted)"
                    strokeOpacity="0.35"
                    strokeDasharray="2 3"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="5"
                    fill="var(--accent)"
                    stroke="var(--surface)"
                    strokeWidth="2.5"
                  />
                </>
              )}

              {/* Interactive hover hit zones */}
              {coords.map((c, i) => (
                <rect
                  key={`hit-${i}`}
                  x={c.x - w / coords.length / 2}
                  y={0}
                  width={w / coords.length}
                  height={h}
                  fill="transparent"
                  onMouseEnter={() => { setHoverIdx(i); }}
                />
              ))}
            </svg>
          </div>
        </div>

        {/* 1-Click Action Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            onClick={() => { onOneClickBet(market, "yes"); }}
            className="gloss-pill-yes squircle-md flex items-center justify-between px-4 py-3 text-sm font-extrabold tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-4 w-4" /> Buy YES · {defaultStakeLabel}
            </span>
            <span>{Math.round(market.yesPrice * 100)}¢</span>
          </button>
          <button
            onClick={() => { onOneClickBet(market, "no"); }}
            className="gloss-pill-no squircle-md flex items-center justify-between px-4 py-3 text-sm font-extrabold tabular-nums"
          >
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-4 w-4" /> Buy NO · {defaultStakeLabel}
            </span>
            <span>{Math.round(market.noPrice * 100)}¢</span>
          </button>
        </div>

        {/* Live Order Book Display */}
        <div className="gloss-card squircle-lg mt-4 p-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="uppercase tracking-wider text-[var(--muted)]">Order Book (YES)</span>
            <span className="text-[var(--ink-2)] tabular-nums">
              Spread {(book.spreadBps / 100).toFixed(1)}¢ · Depth ${(book.depthAt2Pct / 1000).toFixed(1)}k
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4 text-xs tabular-nums">
            {/* Bids */}
            <div>
              <div className="mb-1.5 flex justify-between text-[11px] font-bold text-[var(--muted)]">
                <span>Bid</span>
                <span>Size</span>
              </div>
              <div className="space-y-1">
                {book.bids.map((lvl, i) => (
                  <div
                    key={`b-${i}`}
                    className="relative flex items-center justify-between overflow-hidden rounded-lg px-2 py-1"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-[var(--yes-soft)] transition-all"
                      style={{ width: `${Math.round((lvl.size / maxBookSize) * 100)}%` }}
                    />
                    <span className="relative font-bold text-[var(--yes-ink)]">
                      {Math.round(lvl.price * 100)}¢
                    </span>
                    <span className="relative font-medium text-[var(--ink-2)]">
                      ${lvl.size.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Asks */}
            <div>
              <div className="mb-1.5 flex justify-between text-[11px] font-bold text-[var(--muted)]">
                <span>Ask</span>
                <span>Size</span>
              </div>
              <div className="space-y-1">
                {book.asks.map((lvl, i) => (
                  <div
                    key={`a-${i}`}
                    className="relative flex items-center justify-between overflow-hidden rounded-lg px-2 py-1"
                  >
                    <div
                      className="absolute inset-y-0 right-0 bg-[var(--no-soft)] transition-all"
                      style={{ width: `${Math.round((lvl.size / maxBookSize) * 100)}%` }}
                    />
                    <span className="relative font-bold text-[var(--no-ink)]">
                      {Math.round(lvl.price * 100)}¢
                    </span>
                    <span className="relative font-medium text-[var(--ink-2)]">
                      ${lvl.size.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Statistical Outcome Rating & Historical Decision Model */}
        {signal && (
          <div className="gloss-card squircle-md mt-4 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-[var(--accent)]">
                SPARTA Outcome Rating · {signal.confidence} Confidence
              </span>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-bold text-[var(--accent)] tabular-nums">
                Model {Math.round(signal.modelYesProb * 100)}% YES · +{signal.edgePct}%{" "}
                {signal.recommendedSide.toUpperCase()} Edge
              </span>
            </div>
            <p className="mt-2 leading-relaxed text-[var(--ink-2)]">{signal.summary}</p>
            <div className="mt-2 text-[11px] font-medium text-[var(--muted)] tabular-nums">
              Historical sample: {signal.historicalSample} comparable fixtures · Built for pure edge speculation
            </div>
          </div>
        )}

        {/* Oracle Verifier Rules */}
        <div className="gloss-card squircle-md mt-4 p-4 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[var(--yes-ink)]">
            <ShieldCheck className="h-4 w-4" />
            Verified Resolution Source: {market.resolutionSource}
          </div>
          <p className="mt-1.5 leading-relaxed text-[var(--ink-2)]">{market.resolutionRule}</p>
        </div>
      </div>
    </div>
  );
}
