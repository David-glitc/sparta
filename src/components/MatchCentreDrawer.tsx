"use client";

import React from "react";
import { Activity, Clock, MapPin, Radio, X } from "@/components/icons";
import { type Market, type Match } from "@/lib/types";
import { MarketCard } from "./MarketCard";
import { ClubBadge } from "./ClubBadge";

interface MatchCentreDrawerProps {
  match: Match | null;
  markets: Market[];
  onClose: () => void;
  onTrade: (market: Market, outcome: "yes" | "no") => void;
  onCommitVault: (market: Market, outcome: "yes" | "no", amount: number, launchNow?: boolean) => void;
}

export function MatchCentreDrawer({
  match,
  markets,
  onClose,
  onTrade,
  onCommitVault,
}: MatchCentreDrawerProps) {
  if (!match) return null;

  const attachedMarkets = markets.filter((m) => m.matchId === match.id);
  const homePoss = match.stats?.homePossession ?? 52;
  const awayPoss = match.stats?.awayPossession ?? 48;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm">
      <div className="h-full w-full max-w-xl overflow-y-auto bg-[var(--bg)] p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="text-[var(--muted)]">{match.league}</span>
            {match.status === "live" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--no-soft)] px-2.5 py-0.5 text-[var(--live)] tabular-nums">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
                LIVE {match.clock}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            aria-label="Close match centre"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Score Header with 3-Color Club Flags */}
        <div className="gloss-card squircle-lg p-5">
          <div className="grid grid-cols-3 items-center text-center">
            <div className="flex flex-col items-center gap-1.5">
              <ClubBadge code={match.home.abbr} logo={match.home.logo} size={36} showCode={false} />
              <div className="text-sm font-extrabold text-[var(--ink)]">{match.home.shortName}</div>
            </div>
            <div>
              <div className="text-4xl font-extrabold text-[var(--ink)] tabular-nums">
                {match.home.score !== null ? `${match.home.score}–${match.away.score}` : "vs"}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {match.clock}
              </div>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <ClubBadge code={match.away.abbr} logo={match.away.logo} size={36} showCode={false} />
              <div className="text-sm font-extrabold text-[var(--ink)]">{match.away.shortName}</div>
            </div>
          </div>

          {/* Live Tactical Pitch / Court Visual Still */}
          <div className="mt-4 overflow-hidden rounded-2xl bg-[#0B1220] p-3 text-white">
            <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <Radio className="h-3 w-3" /> Live Match Tracker
              </span>
              <span>{match.home.abbr} Attacking →</span>
            </div>

            <svg viewBox="0 0 360 130" className="h-28 w-full">
              {/* Minimalist Stadium Pitch Lines */}
              <rect x="6" y="6" width="348" height="118" rx="10" fill="#0F1B2E" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
              <line x1="180" y1="6" x2="180" y2="124" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              <circle cx="180" cy="65" r="22" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              <rect x="6" y="34" width="44" height="62" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
              <rect x="310" y="34" width="44" height="62" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />

              {/* Goal / Shot trajectory arc */}
              <path
                d="M 245 48 Q 290 36 346 62"
                fill="none"
                stroke="#10D87E"
                strokeWidth="2"
                strokeDasharray="4 4"
                className="animate-chart-draw"
              />
              {/* Animated live ball pulse */}
              <circle cx="245" cy="48" r="10" fill="#3B82F6" fillOpacity="0.28" className="live-dot" />
              <circle cx="245" cy="48" r="4.5" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2" />
              <circle cx="346" cy="62" r="4" fill="#10D87E" />
            </svg>

            {/* Momentum / Possession Bar */}
            <div className="mt-2">
              <div className="flex justify-between text-[10px] font-bold tabular-nums text-slate-300">
                <span>{match.home.abbr} {homePoss}%</span>
                <span className="text-slate-400">Possession &amp; Momentum</span>
                <span>{awayPoss}% {match.away.abbr}</span>
              </div>
              <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="bg-[#3B82F6]" style={{ width: `${homePoss}%` }} />
                <div className="bg-[#10D87E]" style={{ width: `${awayPoss}%` }} />
              </div>
            </div>
          </div>

          {match.venueName && (
            <div className="mt-3 flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--muted)]">
              <MapPin className="h-3.5 w-3.5" />
              {match.venueName}
            </div>
          )}
        </div>

        {/* Live Stats */}
        {match.stats && (
          <div className="gloss-card squircle-md mt-4 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
              Match Stats
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
              <div className="gloss-surface squircle-sm p-2.5">
                <div className="text-[10px] font-bold text-[var(--muted)]">Shots</div>
                <div className="mt-0.5 text-sm font-extrabold text-[var(--ink)]">
                  {match.stats.homeShots ?? 0} – {match.stats.awayShots ?? 0}
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-2.5">
                <div className="text-[10px] font-bold text-[var(--muted)]">On Target</div>
                <div className="mt-0.5 text-sm font-extrabold text-[var(--ink)]">
                  {match.stats.homeShotsOnTarget ?? 0} – {match.stats.awayShotsOnTarget ?? 0}
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-2.5">
                <div className="text-[10px] font-bold text-[var(--muted)]">xG</div>
                <div className="mt-0.5 text-sm font-extrabold text-[var(--accent)]">
                  {match.stats.homeXg?.toFixed(2) ?? "0.00"} – {match.stats.awayXg?.toFixed(2) ?? "0.00"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Live Play-by-Play Update Logs */}
        {match.events.length > 0 && (
          <div className="gloss-card squircle-md mt-4 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Live Match Commentary Log
            </div>
            <div className="mt-3 space-y-2.5">
              {match.events.map((ev) => (
                <div
                  key={ev.id}
                  className="gloss-surface squircle-sm flex items-start justify-between gap-3 p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--ink)]">
                      <span className="mr-2 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent)] tabular-nums">
                        {ev.minute}
                      </span>
                      {ev.headline}
                    </div>
                    {ev.detail && (
                      <p className="mt-1 text-[11px] text-[var(--muted)]">{ev.detail}</p>
                    )}
                  </div>
                  {ev.impactBps !== undefined && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        ev.impactBps >= 0
                          ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                          : "bg-[var(--no-soft)] text-[var(--no-ink)]"
                      }`}
                    >
                      {ev.impactBps >= 0
                        ? `+${(ev.impactBps / 100).toFixed(1)}¢`
                        : `${(ev.impactBps / 100).toFixed(1)}¢`}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Attached Markets */}
        <div className="mt-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Live Markets ({attachedMarkets.length})
          </div>
          <div className="space-y-3">
            {attachedMarkets.map((m) => (
              <MarketCard
                key={m.id}
                market={m}
                match={match}
                onTrade={onTrade}
                onCommitVault={onCommitVault}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
