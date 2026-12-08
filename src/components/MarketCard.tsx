"use client";

import React from "react";
import { Flame, TrendingDown, TrendingUp } from "@/components/icons";
import { extractSportsEntities } from "@/lib/sports-entity-index";
import { type Market, type Match } from "@/lib/types";
import { PolymarketIcon, WorldIcon } from "./BrandIcons";

interface MarketCardProps {
  market: Market;
  match?: Match;
  stakeUsd?: number;
  matchedEntities?: string[];
  onTrade: (market: Market, outcome: "yes" | "no") => void;
  onInspectMatch?: (match: Match) => void;
  onCommitVault?: (market: Market, outcome: "yes" | "no", amount: number, launchNow?: boolean) => void;
}

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(1)}k`;
  return `$${Math.round(amount).toLocaleString()}`;
}

export function MarketCard({
  market,
  match,
  stakeUsd = 25,
  matchedEntities,
  onTrade,
  onInspectMatch,
  onCommitVault,
}: MarketCardProps) {
  const isPool = market.status === "commit_vault";
  const yesPct = Math.round(market.yesPrice * 100);
  const noPct = Math.round(market.noPrice * 100);
  const deltaPts = Math.round(market.priceChange24h * 100);
  const yesPayout = Math.round(stakeUsd / Math.max(0.05, yesPct / 100));
  const noPayout = Math.round(stakeUsd / Math.max(0.05, noPct / 100));

  const entityPills =
    matchedEntities && matchedEntities.length > 0
      ? matchedEntities.slice(0, 2)
      : extractSportsEntities(market.question)
          .filter((e) => e.sport === market.sport && (e.kind === "club" || e.kind === "athlete"))
          .map((e) => e.name)
          .slice(0, 2);

  return (
    <article className="gloss-card squircle-md p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {match?.status === "live" ? (
            <button
              type="button"
              onClick={() => onInspectMatch?.(match)}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--no-soft)] px-2 py-0.5 font-extrabold text-[var(--live)] tabular-nums"
            >
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
              LIVE {match.clock}
            </button>
          ) : (
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-bold uppercase tracking-wider text-[var(--ink-2)]">
              {market.league}
            </span>
          )}
          {entityPills.map((name) => (
            <span
              key={name}
              className="inline-flex items-center rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]"
            >
              {name}
            </span>
          ))}
        </div>

        {market.venue === "pm-amm" ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--yes-ink)]">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
            Live
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-2)]">
            {market.venue === "world" ? (
              <>
                <WorldIcon size={11} className="text-[var(--muted)]" /> World
              </>
            ) : (
              <>
                <PolymarketIcon size={11} className="text-[var(--muted)]" /> Polymarket
              </>
            )}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-start justify-between gap-3">
        <h3 className="text-[15px] font-bold leading-snug text-[var(--ink)]">{market.question}</h3>
        {deltaPts !== 0 && (
          <span
            className={`inline-flex shrink-0 items-center gap-0.5 text-xs font-bold tabular-nums ${
              deltaPts >= 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"
            }`}
          >
            {deltaPts >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {deltaPts >= 0 ? `+${deltaPts}¢` : `${deltaPts}¢`}
          </span>
        )}
      </div>

      {isPool ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onCommitVault?.(market, "yes", stakeUsd, false)}
            className="gloss-pill-yes squircle-sm py-2 text-xs font-bold"
          >
            Back YES
          </button>
          <button
            type="button"
            onClick={() => onCommitVault?.(market, "no", stakeUsd, false)}
            className="gloss-pill-no squircle-sm py-2 text-xs font-bold"
          >
            Back NO
          </button>
          <button
            type="button"
            onClick={() => onCommitVault?.(market, "yes", 0, true)}
            className="gloss-cta squircle-sm py-2 text-xs font-bold"
          >
            Open Live
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 tabular-nums">
          <button
            type="button"
            onClick={() => { onTrade(market, "yes"); }}
            className="gloss-pill-yes squircle-sm flex flex-col items-stretch px-3 py-2 text-left"
          >
            <span className="flex items-baseline justify-between gap-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" /> Yes
              </span>
              <span className="text-sm">{yesPct}¢</span>
            </span>
            <span className="mt-0.5 text-[11px] font-medium opacity-85">
              ${stakeUsd} pays <span className="font-bold">${yesPayout}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => { onTrade(market, "no"); }}
            className="gloss-pill-no squircle-sm flex flex-col items-stretch px-3 py-2 text-left"
          >
            <span className="flex items-baseline justify-between gap-2 text-xs font-extrabold">
              <span className="inline-flex items-center gap-1">
                <TrendingDown className="h-3.5 w-3.5" /> No
              </span>
              <span className="text-sm">{noPct}¢</span>
            </span>
            <span className="mt-0.5 text-[11px] font-medium opacity-85">
              ${stakeUsd} pays <span className="font-bold">${noPayout}</span>
            </span>
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] font-medium text-[var(--muted)] tabular-nums">
        <span className="inline-flex items-center gap-2">
          <span>Liq {formatCompactUsd(market.liquidity)}</span>
          <span className="text-[var(--faint)]">·</span>
          <span>Vol {formatCompactUsd(market.volume24h)}</span>
        </span>
        {market.creatorFeeBps > 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--gold)]">
            <Flame className="h-3 w-3" />@{market.creatorHandle} · 0.1%
          </span>
        ) : (
          <span>{market.venue === "world" ? "Powered by World" : "Polymarket CLOB"}</span>
        )}
      </div>
    </article>
  );
}
