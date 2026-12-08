"use client";

import React from "react";
import { BarChart2 as BarChart3, Flame, Shield, TrendingUp, Zap } from "@/components/icons";
import type { Market, Match } from "@/lib/types";
import { computeOutcomeSignal } from "@/lib/outcome-model";

interface SportsAnalyticsCardProps {
  matches: Match[];
  markets: Market[];
  onLaunchPmAmm?: (market: Market) => void;
}

export function SportsAnalyticsCard({
  matches,
  markets,
  onLaunchPmAmm,
}: SportsAnalyticsCardProps) {
  const featuredMarkets = markets.slice(0, 4);
  const liveCount = matches.filter((m) => m.status === "live").length;

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink)]">
            Sports Intelligence &amp; Edge Matrix
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
          <span className="rounded-full bg-[var(--yes-soft)] px-2 py-0.5 font-bold text-[var(--yes-ink)]">
            {liveCount} Live Fixtures
          </span>
          <span>{markets.length} Active Markets</span>
        </div>
      </div>

      {/* Compact Data Visualization Grid */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {featuredMarkets.map((mk) => {
          const signal = computeOutcomeSignal(mk);
          const marketPct = Math.round(mk.yesPrice * 100);
          const modelPct = Math.round(signal.modelYesProb * 100);
          const isPmAmm = mk.venue === "pm-amm";

          return (
            <div
              key={mk.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/75 p-3 transition hover:border-[var(--accent)]/40"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-bold uppercase tracking-wider text-[var(--muted)]">
                    {mk.league}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isPmAmm
                        ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                        : "bg-[var(--surface)] text-[var(--ink-2)]"
                    }`}
                  >
                    {isPmAmm ? "SPARTA · Live" : mk.venue === "world" ? "World · Soon" : "Polymarket"}
                  </span>
                </div>
                <a
                  href={`/app/market/${encodeURIComponent(mk.id)}`}
                  className="line-clamp-2 text-[13px] font-bold leading-snug text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  {mk.question}
                </a>
              </div>

              {/* Compact Dual Bar: Market Price vs SPARTA Fair Forecast */}
              <div className="space-y-1 tabular-nums">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--muted)]">Market {marketPct}%</span>
                  <span className="font-bold text-[var(--accent)]">
                    Model {modelPct}% ({signal.edgePct >= 0 ? "+" : ""}
                    {signal.edgePct}%)
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                    <div
                      className="h-full rounded-full bg-[var(--ink)]"
                      style={{ width: `${marketPct}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${modelPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                <span className="inline-flex items-center gap-1 truncate text-[var(--muted)]">
                  <Shield className="h-3 w-3 shrink-0 text-[var(--yes-ink)]" />
                  {(mk.resolutionSource.split("·")[0] ?? "").trim()}
                </span>
                {!isPmAmm && onLaunchPmAmm ? (
                  <button
                    type="button"
                    onClick={() => { onLaunchPmAmm(mk); }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-bold text-white transition hover:brightness-110"
                  >
                    <Zap className="h-3 w-3" />
                    Create Market
                  </button>
                ) : (
                  <a
                    href={`/app/market/${encodeURIComponent(mk.id)}`}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-[var(--yes-ink)] hover:underline"
                  >
                    <TrendingUp className="h-3 w-3" />
                    Trade Live →
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Coming Soon: Player Cards & Collectable Unlocks Teaser */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <Flame className="h-3.5 w-3.5 text-[var(--gold)]" />
          <span className="font-bold text-[var(--ink)]">
            Player Cards &amp; Collectable Unlocks
          </span>
          <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
            Coming Soon
          </span>
        </div>
        <span className="text-[11px] text-[var(--muted)]">
          Earn SPARTA Points &amp; Streaks now to unlock Genesis Athlete Cards.
        </span>
      </div>
    </section>
  );
}
