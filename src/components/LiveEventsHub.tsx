"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Flame, Radio, Shield, TrendingUp, Zap } from "@/components/icons";
import type { Market, Match, SportKey } from "@/lib/types";
import { ClubBadge } from "./ClubBadge";
import { PolymarketIcon, WorldIcon } from "./BrandIcons";
import { playClickSound } from "@/lib/sound";
import { extractSportsEntities } from "@/lib/sports-entity-index";

interface LiveEventsHubProps {
  matches: Match[];
  markets: Market[];
  defaultStakeUsd: number;
  onQuickTrade: (market: Market, outcome: "yes" | "no") => void;
  onLaunchPmAmm: (market: Market) => void | Promise<void>;
  onOpenMatchDrawer: (match: Match) => void;
}

const SPORT_TABS: Array<{ id: SportKey; label: string }> = [
  { id: "all", label: "All Events" },
  { id: "football", label: "Football" },
  { id: "basketball", label: "NBA" },
  { id: "tennis", label: "Tennis" },
  { id: "motorsport", label: "Formula 1" },
  { id: "esports", label: "Esports & UFC" },
];

function formatSettlement(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Settling soon";
  const hrs = Math.floor(diffMs / 3_600_000);
  if (hrs < 24) return `${Math.max(1, hrs)}h left`;
  return `${Math.ceil(hrs / 24)}d left`;
}

export function LiveEventsHub({
  matches,
  markets,
  defaultStakeUsd,
  onQuickTrade,
  onLaunchPmAmm,
  onOpenMatchDrawer,
}: LiveEventsHubProps) {
  const [sport, setSport] = useState<SportKey>("all");
  const [viewMode, setViewMode] = useState<"all" | "live" | "pmamm">("all");
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  const filteredMatches = useMemo(() => {
    let list = matches;
    if (sport !== "all") list = list.filter((m) => m.sport === sport);
    if (viewMode === "live") list = list.filter((m) => m.status === "live");
    return list;
  }, [matches, sport, viewMode]);

  const filteredMarkets = useMemo(() => {
    let list = markets;
    if (sport !== "all") list = list.filter((m) => m.sport === sport);
    if (viewMode === "pmamm") list = list.filter((m) => m.venue === "pm-amm");
    return list;
  }, [markets, sport, viewMode]);

  const liveMatches = useMemo(
    () => filteredMatches.filter((m) => m.status === "live"),
    [filteredMatches]
  );
  const upcomingMatches = useMemo(
    () => filteredMatches.filter((m) => m.status === "upcoming").slice(0, 10),
    [filteredMatches]
  );
  const pmAmmMarkets = useMemo(
    () => filteredMarkets.filter((m) => m.venue === "pm-amm"),
    [filteredMarkets]
  );
  const externalMarkets = useMemo(
    () => filteredMarkets.filter((m) => m.venue !== "pm-amm"),
    [filteredMarkets]
  );

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--yes-ink)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--yes)]" />
            Live Now · Real-Time Events &amp; SPARTA Live Markets
          </div>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Live Events
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs font-semibold">
          {(
            [
              { id: "all", label: `All (${filteredMarkets.length})` },
              { id: "live", label: `In-Play (${liveMatches.length})` },
              { id: "pmamm", label: `SPARTA Live (${pmAmmMarkets.length})` },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                playClickSound();
                setViewMode(mode.id);
              }}
              className={`rounded-lg px-2.5 py-1.5 transition ${
                viewMode === mode.id
                  ? "bg-[var(--ink)] text-[var(--surface)]"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sport Filter Pills */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {SPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              playClickSound();
              setSport(t.id);
            }}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              sport === t.id
                ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)] hover:border-[var(--ink)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: LIVE NOW IN-PLAY SCOREBOARD */}
      {liveMatches.length > 0 && viewMode !== "pmamm" && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5 text-[var(--yes-ink)]">
              <Radio className="h-3.5 w-3.5" /> Live In-Play ({liveMatches.length})
            </span>
            <span>Real-time ESPN Feed</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {liveMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  onOpenMatchDrawer(m);
                }}
                className="gloss-card squircle-md flex flex-col gap-2.5 p-4 text-left transition hover:border-[var(--accent)]"
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="truncate text-[var(--muted)]">{m.league}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] text-[var(--yes-ink)] tabular-nums">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--yes)]" />
                    {m.clock}
                  </span>
                </div>
                <div className="space-y-1.5 text-sm font-bold text-[var(--ink)] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <ClubBadge name={m.home.shortName} code={m.home.abbr} sport={m.sport} logo={m.home.logo} size={20} />
                      <span className="truncate">{m.home.name}</span>
                    </span>
                    <span className="text-base font-extrabold">{m.home.score ?? 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <ClubBadge name={m.away.shortName} code={m.away.abbr} sport={m.sport} logo={m.away.logo} size={20} />
                      <span className="truncate">{m.away.name}</span>
                    </span>
                    <span className="text-base font-extrabold">{m.away.score ?? 0}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 2: ON-CHAIN SOLANA DEVNET pm-AMM MARKETS (Polymarket/Rainmaker Row Cadence) */}
      {pmAmmMarkets.length > 0 && viewMode !== "live" && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
              <Zap className="h-3.5 w-3.5 text-[var(--accent)]" />
              SPARTA Live Markets ({pmAmmMarkets.length})
            </span>
            <span className="text-[11px] font-semibold normal-case text-[var(--yes-ink)]">
              Instant Buy/Sell · 0.1% Creator Fee
            </span>
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            {pmAmmMarkets.map((mk) => {
              const yesPct = Math.round(mk.yesPrice * 100);
              const noPct = Math.round(mk.noPrice * 100);
              const yesPayout = Math.round(defaultStakeUsd / Math.max(0.05, yesPct / 100));
              const noPayout = Math.round(defaultStakeUsd / Math.max(0.05, noPct / 100));
              const entities = extractSportsEntities(mk.question)
                .filter((e) => e.sport === mk.sport && (e.kind === "club" || e.kind === "athlete"))
                .map((e) => e.name)
                .slice(0, 2);
              return (
                <div
                  key={mk.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-[var(--surface-2)]/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-bold uppercase tracking-wider text-[var(--ink-2)]">
                        {mk.league}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--yes-ink)]">
                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                        Live
                      </span>
                      {entities.map((ent) => (
                        <span
                          key={ent}
                          className="inline-flex items-center rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]"
                        >
                          {ent}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3 w-3" /> {formatSettlement(mk.closeAt)}
                      </span>
                    </div>
                    <Link
                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                      className="block text-[15px] font-bold leading-snug text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {mk.question}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-medium text-[var(--muted)] tabular-nums">
                      <span>Liq ${mk.liquidity.toLocaleString()}</span>
                      <span>·</span>
                      <span>Vol ${mk.volume24h.toLocaleString()}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Shield className="h-3 w-3 text-[var(--yes-ink)]" />
                        {(mk.resolutionSource.split("·")[0] ?? "").trim()}
                      </span>
                    </div>
                  </div>

                  {/* Clean Inline YES / NO 1-Click Trade Pills with Payouts */}
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <button
                      type="button"
                      onClick={() => { onQuickTrade(mk, "yes"); }}
                      className="flex min-w-[104px] flex-col items-center justify-center rounded-xl border border-[var(--yes)]/30 bg-[var(--yes-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--yes-ink)] transition hover:bg-[var(--yes)] hover:text-white"
                      title={`Buy $${defaultStakeUsd} YES`}
                    >
                      <span>Yes {yesPct}¢</span>
                      <span className="text-[10px] font-semibold opacity-80">
                        ${defaultStakeUsd} → ${yesPayout}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { onQuickTrade(mk, "no"); }}
                      className="flex min-w-[104px] flex-col items-center justify-center rounded-xl border border-[var(--no)]/30 bg-[var(--no-soft)] px-3 py-1.5 text-xs font-extrabold text-[var(--no-ink)] transition hover:bg-[var(--no)] hover:text-white"
                      title={`Buy $${defaultStakeUsd} NO`}
                    >
                      <span>No {noPct}¢</span>
                      <span className="text-[10px] font-semibold opacity-80">
                        ${defaultStakeUsd} → ${noPayout}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 3: LIVE POLYMARKET MARKETS (Read Live CLOB + 1-Click Launch on SPARTA pm-AMM) */}
      {externalMarkets.length > 0 && viewMode === "all" && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[var(--accent)]" />
              Global Sports Markets · Polymarket CLOB ({externalMarkets.length})
            </span>
            <span className="text-[11px] font-semibold normal-case">
              Create any market on SPARTA in 1 click
            </span>
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            {externalMarkets.slice(0, 12).map((mk) => {
              const yesPct = Math.round(mk.yesPrice * 100);
              const entities = extractSportsEntities(mk.question)
                .filter((e) => e.sport === mk.sport && (e.kind === "club" || e.kind === "athlete"))
                .map((e) => e.name)
                .slice(0, 2);
              return (
                <div
                  key={mk.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-[var(--surface-2)]/60 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-2)]">
                        {mk.venue === "world" ? <WorldIcon size={11} /> : <PolymarketIcon size={11} />}
                        {mk.venue === "world" ? "World" : "Polymarket"}
                      </span>
                      <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-bold uppercase tracking-wider text-[var(--ink-2)]">
                        {mk.league}
                      </span>
                      {entities.map((ent) => (
                        <span
                          key={ent}
                          className="inline-flex items-center rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]"
                        >
                          {ent}
                        </span>
                      ))}
                      <span className="tabular-nums">Liq ${mk.liquidity.toLocaleString()} · Vol ${mk.volume24h.toLocaleString()}</span>
                    </div>
                    <Link
                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                      className="block text-[14px] font-bold leading-snug text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {mk.question}
                    </Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ink)]">
                      Yes {yesPct}¢
                    </span>
                    <button
                      type="button"
                      disabled={launchingId === mk.id}
                      onClick={async () => {
                        setLaunchingId(mk.id);
                        try {
                          await onLaunchPmAmm(mk);
                        } finally {
                          setLaunchingId(null);
                        }
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      {launchingId === mk.id ? "Creating..." : "Create Market"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 4: UPCOMING SCHEDULED FIXTURES (Real ESPN Schedule) */}
      {upcomingMatches.length > 0 && viewMode !== "pmamm" && (
        <section className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Upcoming Fixtures ({upcomingMatches.length})
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {upcomingMatches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  onOpenMatchDrawer(m);
                }}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-left transition hover:border-[var(--ink)]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] font-bold text-[var(--muted)]">{m.league}</div>
                  <div className="truncate text-xs font-bold text-[var(--ink)]">
                    {m.home.shortName} vs {m.away.shortName}
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-[var(--surface-2)] px-2 py-1 text-[11px] font-semibold text-[var(--ink-2)] tabular-nums">
                  {m.clock}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
