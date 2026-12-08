"use client";

import React from "react";
import { CheckCircle as CheckCircle2, Shield as ShieldCheck, X, Zap } from "@/components/icons";
import { type SeasonBanner } from "@/lib/sports-assets";
import { type Market } from "@/lib/types";
import { ClubBadge, SportIllustration } from "./ClubBadge";

interface SeasonDrawerProps {
  season: SeasonBanner | null;
  markets: Market[];
  defaultStakeLabel: string;
  onClose: () => void;
  onOneClickBet: (market: Market, outcome: "yes" | "no") => void;
}

export function SeasonDrawer({
  season,
  markets,
  defaultStakeLabel,
  onClose,
  onOneClickBet,
}: SeasonDrawerProps) {
  if (!season) return null;

  const seasonMarkets = markets.filter((m) => m.sport === season.sport);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm">
      <div className="h-full w-full max-w-xl overflow-y-auto border-l border-[var(--border)] bg-[var(--bg)] p-5 shadow-2xl">
        {/* Season Banner Header */}
        <div
          className="squircle-lg relative overflow-hidden p-5 text-white shadow-lg"
          style={{
            background: `linear-gradient(135deg, ${season.accentFrom} 0%, ${season.accentTo} 100%)`,
          }}
        >
          <button
            onClick={onClose}
            className="absolute right-3.5 top-3.5 rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
            aria-label="Close season browser"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                {season.status} · {season.volumeLabel}
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight">{season.title}</h2>
              <p className="mt-0.5 text-xs text-white/80">{season.subtitle}</p>
            </div>
            <SportIllustration sport={season.sport} size={56} className="shrink-0 text-white/30" />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {season.featuredClubs.map((code) => (
              <span
                key={code}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 backdrop-blur-sm"
              >
                <ClubBadge code={code} size={20} showCode={false} />
                <span className="text-[11px] font-bold text-white">{code}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Oracle Verifier Strip */}
        <div className="gloss-card squircle-md mt-4 flex items-center gap-2.5 p-3.5 text-xs">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--yes-ink)]" />
          <div>
            <span className="font-bold text-[var(--ink)]">Oracle Verifier: </span>
            <span className="text-[var(--muted)]">{season.oracleFeed}</span>
          </div>
        </div>

        {/* Live & Upcoming On-Chain Markets */}
        <div className="mt-5">
          <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Live &amp; Upcoming Markets ({seasonMarkets.length})
          </div>
          <div className="space-y-3">
            {seasonMarkets.length > 0 ? (
              seasonMarkets.map((mk) => (
                <div key={mk.id} className="gloss-card squircle-md p-4">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted)]">
                    <span>{mk.league}</span>
                    <span className="tabular-nums">Vol ${(mk.volume24h / 1000).toFixed(1)}k</span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-[var(--ink)]">{mk.question}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => { onOneClickBet(mk, "yes"); }}
                      className="gloss-pill-yes squircle-sm flex items-center justify-between px-3 py-2 text-xs font-bold tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" /> YES · {defaultStakeLabel}
                      </span>
                      <span>{Math.round(mk.yesPrice * 100)}¢</span>
                    </button>
                    <button
                      onClick={() => { onOneClickBet(mk, "no"); }}
                      className="gloss-pill-no squircle-sm flex items-center justify-between px-3 py-2 text-xs font-bold tabular-nums"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" /> NO · {defaultStakeLabel}
                      </span>
                      <span>{Math.round(mk.noPrice * 100)}¢</span>
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="gloss-surface squircle-md p-5 text-center text-xs text-[var(--muted)]">
                New fixtures opening soon. Create a custom market anytime to earn 0.1%.
              </div>
            )}
          </div>
        </div>

        {/* Past Matches & Verified Outcomes */}
        <div className="mt-6">
          <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Past Results &amp; Oracle Summaries
          </div>
          <div className="space-y-2.5">
            {season.pastMatches.map((pm) => (
              <div key={pm.id} className="gloss-card squircle-md p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <ClubBadge code={pm.homeCode} size={24} />
                    <span className="rounded-md bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--ink)] tabular-nums">
                      {pm.score}
                    </span>
                    <ClubBadge code={pm.awayCode} size={24} />
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--muted)]">{pm.date}</span>
                </div>
                <p className="mt-2 text-xs text-[var(--ink-2)]">{pm.summary}</p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--yes-ink)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {pm.resolvedOutcome}
                  </span>
                  <span className="text-[var(--muted)]">{pm.oracleSource}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
