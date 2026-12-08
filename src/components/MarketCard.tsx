"use client";

import React from "react";
import { Flame, TrendingDown, TrendingUp, Zap } from "@/components/icons";
import { type Market, type Match } from "@/lib/types";
import { WorldIcon } from "./BrandIcons";

interface MarketCardProps {
  market: Market;
  match?: Match;
  onTrade: (market: Market, outcome: "yes" | "no") => void;
  onInspectMatch?: (match: Match) => void;
  onCommitVault?: (market: Market, outcome: "yes" | "no", amount: number, launchNow?: boolean) => void;
}

export function MarketCard({
  market,
  match,
  onTrade,
  onInspectMatch,
  onCommitVault,
}: MarketCardProps) {
  const isPool = market.status === "commit_vault";
  const yesPct = Math.round(market.yesPrice * 100);
  const noPct = Math.round(market.noPrice * 100);
  const deltaPts = Math.round(market.priceChange24h * 100);

  return (
    <article className="gloss-card squircle-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          {match?.status === "live" ? (
            <button
              onClick={() => onInspectMatch?.(match)}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--no-soft)] px-2 py-0.5 font-bold text-[var(--live)] tabular-nums"
            >
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
              LIVE {match.clock}
            </button>
          ) : (
            <span className="font-semibold text-[var(--muted)]">{market.league}</span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
          {market.venue === "world" ? (
            <>
              <WorldIcon size={12} className="text-[var(--yes-ink)]" /> World
            </>
          ) : (
            <>
              <Flame className="h-3 w-3 text-[var(--gold)]" /> Creator Market
            </>
          )}
        </span>
      </div>

      <div className="mt-2.5 flex items-start justify-between gap-3">
        <h3 className="text-sm font-bold leading-snug text-[var(--ink)]">{market.question}</h3>
        <span
          className={`inline-flex shrink-0 items-center gap-0.5 text-xs font-bold tabular-nums ${
            deltaPts >= 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"
          }`}
        >
          {deltaPts >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
          {deltaPts >= 0 ? `+${deltaPts}¢` : `${deltaPts}¢`}
        </span>
      </div>

      {isPool ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            onClick={() => onCommitVault?.(market, "yes", 25, false)}
            className="gloss-pill-yes squircle-sm py-2 text-xs font-bold"
          >
            Back YES
          </button>
          <button
            onClick={() => onCommitVault?.(market, "no", 25, false)}
            className="gloss-pill-no squircle-sm py-2 text-xs font-bold"
          >
            Back NO
          </button>
          <button
            onClick={() => onCommitVault?.(market, "yes", 0, true)}
            className="gloss-cta squircle-sm py-2 text-xs font-bold"
          >
            Open Live
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => { onTrade(market, "yes"); }}
            className="gloss-pill-yes squircle-sm flex items-center justify-between px-3 py-2 text-xs font-bold tabular-nums"
          >
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" /> YES
            </span>
            <span>{yesPct}¢</span>
          </button>
          <button
            onClick={() => { onTrade(market, "no"); }}
            className="gloss-pill-no squircle-sm flex items-center justify-between px-3 py-2 text-xs font-bold tabular-nums"
          >
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" /> NO
            </span>
            <span>{noPct}¢</span>
          </button>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[11px] font-medium text-[var(--muted)] tabular-nums">
        <span>Vol ${(market.volume24h / 1000).toFixed(1)}k</span>
        {market.creatorFeeBps > 0 ? (
          <span className="font-semibold text-[var(--gold)]">@{market.creatorHandle} · 0.1%</span>
        ) : (
          <span>Powered by World</span>
        )}
      </div>
    </article>
  );
}
