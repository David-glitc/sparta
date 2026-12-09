"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "@/components/icons";
import { useCoinGeckoPulseQuery } from "@/lib/queries";

const FAN_TOKEN_META: ReadonlyArray<{ id: string; symbol: string; club: string }> = [
  { id: "paris-saint-germain-fan-token", symbol: "PSG", club: "Paris SG" },
  { id: "fc-barcelona-fan-token", symbol: "BAR", club: "FC Barcelona" },
  { id: "chiliz", symbol: "CHZ", club: "Chiliz" },
  { id: "manchester-city-fan-token", symbol: "CITY", club: "Man City" },
  { id: "ac-milan-fan-token", symbol: "ACM", club: "AC Milan" },
  { id: "inter-milan-fan-token", symbol: "INTER", club: "Inter Milan" },
  { id: "juventus-fan-token", symbol: "JUV", club: "Juventus" },
];

function formatCompactUsd(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "$0";
  if (val >= 1_000_000_000) return `$${(val / 1_000_000_000).toFixed(2)}B`;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

function formatTokenPrice(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "—";
  if (val >= 100) return `$${val.toFixed(2)}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  if (val >= 0.01) return `$${val.toFixed(3)}`;
  return `$${val.toFixed(5)}`;
}

export function CoinGeckoPulseCard() {
  const [view, setView] = useState<"fan" | "pools">("fan");
  const { data, isLoading, isFetching, refetch } = useCoinGeckoPulseQuery();

  const solMetric = data?.collateral?.solana ?? null;
  const fanTokens = data?.fanTokens ?? {};
  const trendingPools = data?.trendingPools ?? [];

  const availableFanTokens = FAN_TOKEN_META.map((meta) => ({
    ...meta,
    metric: fanTokens[meta.id] ?? null,
  })).filter((row) => row.metric !== null);

  return (
    <section className="gloss-card squircle-md p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Solana Market Pulse
          </span>
        </div>
        <button
          type="button"
          onClick={() => { void refetch(); }}
          title="Refresh CoinGecko prices"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Live SOL Collateral Strip */}
      {solMetric && (
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs tabular-nums">
          <span className="font-bold text-[var(--ink)]">SOL / USD</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-[var(--ink)]">
              {formatTokenPrice(solMetric.usd)}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                solMetric.usd_24h_change >= 0
                  ? "text-[var(--yes-ink)]"
                  : "text-[var(--no-ink)]"
              }`}
            >
              {solMetric.usd_24h_change >= 0 ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {solMetric.usd_24h_change >= 0 ? "+" : ""}
              {solMetric.usd_24h_change.toFixed(1)}%
            </span>
          </div>
        </div>
      )}

      {/* Switcher: Sports Fan Tokens vs Solana DEX Trending Pools */}
      <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-2)] p-0.5 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => { setView("fan"); }}
          className={`rounded-lg py-1.5 transition ${
            view === "fan"
              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Fan Tokens
        </button>
        <button
          type="button"
          onClick={() => { setView("pools"); }}
          className={`rounded-lg py-1.5 transition ${
            view === "pools"
              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
              : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          Solana DEX
        </button>
      </div>

      {/* Content */}
      <div className="mt-2.5">
        {isLoading ? (
          <div className="space-y-2 py-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-7 animate-pulse rounded-lg bg-[var(--surface-2)]"
              />
            ))}
          </div>
        ) : data?.ok === false ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-3 py-3 text-[11px] text-[var(--muted)]">
            Live CoinGecko market pulse unavailable right now.
          </div>
        ) : view === "fan" ? (
          availableFanTokens.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-3 py-3 text-[11px] text-[var(--muted)]">
              No live sports fan token quotes returned.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-xs tabular-nums">
              {availableFanTokens.map((row) => {
                const change = row.metric?.usd_24h_change ?? 0;
                const positive = change >= 0;
                return (
                  <li
                    key={row.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[var(--ink)]">
                        {row.symbol}
                      </span>
                      <span className="ml-1.5 truncate text-[11px] text-[var(--muted)]">
                        {row.club}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-semibold text-[var(--ink)]">
                        {formatTokenPrice(row.metric?.usd ?? 0)}
                      </span>
                      <span
                        className={`w-12 text-right text-[11px] font-bold ${
                          positive
                            ? "text-[var(--yes-ink)]"
                            : "text-[var(--no-ink)]"
                        }`}
                      >
                        {positive ? "+" : ""}
                        {change.toFixed(1)}%
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : trendingPools.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] px-3 py-3 text-[11px] text-[var(--muted)]">
            No live Solana trending pools returned right now.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)] text-xs tabular-nums">
            {trendingPools.slice(0, 5).map((pool) => {
              const positive = pool.priceChange24h >= 0;
              return (
                <li key={pool.id} className="py-1.5">
                  <a
                    href={pool.poolUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 truncate font-bold text-[var(--ink)] group-hover:text-[var(--accent)]">
                        <span className="truncate">
                          {pool.baseTokenSymbol}/{pool.quoteTokenSymbol}
                        </span>
                        <ArrowUpRight className="h-3 w-3 shrink-0 opacity-60" />
                      </div>
                      <div className="text-[10px] text-[var(--muted)]">
                        24h vol {formatCompactUsd(pool.volume24hUsd)}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-[11px] font-bold ${
                        positive
                          ? "text-[var(--yes-ink)]"
                          : "text-[var(--no-ink)]"
                      }`}
                    >
                      {positive ? "+" : ""}
                      {pool.priceChange24h.toFixed(1)}%
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Explicit Clickable CoinGecko Attribution */}
      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-[10px] text-[var(--muted)]">
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--muted)] transition hover:text-[var(--accent)]"
        >
          Data by CoinGecko API
          <ArrowUpRight className="h-2.5 w-2.5" />
        </a>
        <span className="tabular-nums">60s SWR</span>
      </div>
    </section>
  );
}
