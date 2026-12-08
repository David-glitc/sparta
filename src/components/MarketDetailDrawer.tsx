"use client";

import React, { useEffect, useState } from "react";
import { Shield as ShieldCheck, TrendingUp, X, Zap } from "@/components/icons";
import { type Market, type OrderBook, type VenueId } from "@/lib/types";
import { type MarketLiveResponse } from "@/lib/api-responses";
import { isRecord } from "@/lib/json-guards";
import { WorldIcon } from "./BrandIcons";
import { itemAt } from "@/lib/arrays";

interface MarketDetailDrawerProps {
  market: Market | null;
  defaultStakeLabel: string;
  onClose: () => void;
  onOneClickBet: (market: Market, outcome: "yes" | "no") => void;
}

// Button label -> range the CLOB price-history API understands.
const TIMEFRAMES = { "1H": "1h", "24H": "1d", "1W": "1w", ALL: "max" } as const;
type Timeframe = keyof typeof TIMEFRAMES;

const VENUE_LABELS: Record<VenueId, string> = {
  "pm-amm": "Creator Market",
  world: "World",
  polymarket: "Polymarket",
  kalshi: "Kalshi",
};

type LiveData =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; history: MarketLiveResponse["history"]; book: OrderBook };

function isLiveResponse(body: unknown): body is MarketLiveResponse {
  return isRecord(body) && Array.isArray(body.history) && isRecord(body.book);
}

function pointLabel(unixSeconds: number, timeframe: Timeframe): string {
  const d = new Date(unixSeconds * 1000);
  return timeframe === "1H" || timeframe === "24H"
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function MarketDetailDrawer({
  market,
  defaultStakeLabel,
  onClose,
  onOneClickBet,
}: MarketDetailDrawerProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>("24H");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [live, setLive] = useState<LiveData>({ state: "loading" });
  const marketId = market?.id;

  // Recorded prices and the order book come from the server; nothing here is drawn from a guess.
  useEffect(() => {
    if (!marketId) return;
    const controller = new AbortController();
    setLive({ state: "loading" });
    setHoverIdx(null);
    fetch(`/api/markets/${encodeURIComponent(marketId)}?range=${TIMEFRAMES[timeframe]}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const body: unknown = res.ok ? await res.json() : null;
        setLive(isLiveResponse(body) ? { state: "ready", history: body.history, book: body.book } : { state: "error" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLive({ state: "error" });
      });
    return () => { controller.abort(); };
  }, [marketId, timeframe]);

  if (!market) return null;

  const series = live.state === "ready"
    ? live.history.map((pt) => ({ label: pointLabel(pt.t, timeframe), price: pt.p }))
    : [];
  const book = live.state === "ready" && live.book.source !== "unavailable" ? live.book : null;

  const w = 440;
  const h = 170;
  const pad = 12;
  const prices = series.map((pt) => pt.price);
  const minP = Math.max(0, Math.min(...prices) - 0.06);
  const maxP = Math.min(1, Math.max(...prices) + 0.06);
  const range = Math.max(maxP - minP, 0.05);

  const coords = series.map((pt, i) => ({
    x: pad + (series.length > 1 ? i / (series.length - 1) : 1) * (w - pad * 2),
    y: h - pad - ((pt.price - minP) / range) * (h - pad * 2),
    ...pt,
  }));
  const hasChart = coords.length >= 2;

  const linePath = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${(w - pad).toFixed(1)} ${h - pad} L ${pad} ${h - pad} Z`;

  const hovered = hoverIdx == null ? undefined : itemAt(coords, hoverIdx);
  const shownPrice = hovered?.price ?? market.yesPrice;
  const shownLabel = hovered?.label ?? "Now";
  const maxBookSize = book
    ? Math.max(...book.bids.map((b) => b.size), ...book.asks.map((a) => a.size), 1)
    : 1;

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
                {VENUE_LABELS[market.venue]}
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
                  {Math.round(shownPrice * 100)}¢
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[var(--yes-ink)]">
                  <TrendingUp className="h-3.5 w-3.5" />
                  YES implied · {shownLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-1">
              {(Object.keys(TIMEFRAMES) as Timeframe[]).map((tf) => (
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
            {!hasChart ? (
              <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-6 text-center text-xs font-medium text-[var(--muted)]">
                {live.state === "loading"
                  ? "Loading price history…"
                  : live.state === "error"
                    ? "Couldn't load price history. Showing the current price."
                    : market.clobTokenId
                      ? "No trades recorded in this range."
                      : "No price history for this market yet. Showing the current price."}
              </div>
            ) : (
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

              {/* Hover crosshair & dot */}
              {hovered && (
                <>
                  <line
                    x1={hovered.x}
                    x2={hovered.x}
                    y1={pad}
                    y2={h - pad}
                    stroke="var(--muted)"
                    strokeOpacity="0.35"
                    strokeDasharray="2 3"
                  />
                  <circle
                    cx={hovered.x}
                    cy={hovered.y}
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
            )}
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
            {book && (
              <span className="text-[var(--ink-2)] tabular-nums">
                Spread {(book.spreadBps / 100).toFixed(1)}¢ · Depth ${(book.depthAt2Pct / 1000).toFixed(1)}k
              </span>
            )}
          </div>

          {!book ? (
            <p className="mt-3 text-xs font-medium text-[var(--muted)]">
              {live.state === "loading" ? "Loading order book…" : "No live order book for this market."}
            </p>
          ) : (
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
          )}
        </div>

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
