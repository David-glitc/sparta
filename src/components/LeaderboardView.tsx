"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Award as Trophy, UserPlus } from "@/components/icons";
import { PackAvatar } from "./AvatarPacks";
import { playClickSound } from "@/lib/sound";

interface LeaderRow {
  rank: number;
  handle: string;
  name: string;
  avatarId: string;
  winRate: number;
  roi30d: number;
  creatorVolUsd: number;
  marketsCreated: number;
}

const LEADERS: LeaderRow[] = [
  { rank: 1, handle: "xg_oracle", name: "Tactical Lens", avatarId: "av-1", winRate: 74, roi30d: 148.2, creatorVolUsd: 482000, marketsCreated: 18 },
  { rank: 2, handle: "touchline", name: "Touchline Tactics", avatarId: "av-2", winRate: 71, roi30d: 112.6, creatorVolUsd: 394000, marketsCreated: 14 },
  { rank: 3, handle: "courtside_maya", name: "Maya Lin", avatarId: "av-3", winRate: 68, roi30d: 89.4, creatorVolUsd: 268000, marketsCreated: 11 },
  { rank: 4, handle: "grid_intel", name: "Grid Telemetry", avatarId: "av-4", winRate: 66, roi30d: 74.1, creatorVolUsd: 214000, marketsCreated: 9 },
  { rank: 5, handle: "chelsea_daily", name: "Chelsea Daily", avatarId: "av-5", winRate: 63, roi30d: 58.9, creatorVolUsd: 176000, marketsCreated: 7 },
];

export function LeaderboardView() {
  const [sortBy, setSortBy] = useState<"roi" | "creators">("roi");
  const [followed, setFollowed] = useState<Record<string, boolean>>({ touchline: true });

  const sorted = [...LEADERS].sort((a, b) =>
    sortBy === "roi" ? b.roi30d - a.roi30d : b.creatorVolUsd - a.creatorVolUsd
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--gold)]" />
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            Leaderboard
          </h1>
        </div>
        <div className="flex rounded-full bg-[var(--surface-2)] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("roi");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "roi" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            Top Predictors
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("creators");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "creators" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            Top Creators
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {sorted.map((row, idx) => {
          const isFollowing = Boolean(followed[row.handle]);
          return (
            <div
              key={row.handle}
              className="gloss-card squircle-md flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${
                    idx === 0
                      ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                      : "bg-[var(--surface-2)] text-[var(--muted)]"
                  }`}
                >
                  {idx + 1}
                </span>
                <PackAvatar packId={row.avatarId} size={40} />
                <div>
                  <Link
                    href={`/u/${encodeURIComponent(row.handle)}`}
                    className="inline-flex items-center gap-1 text-sm font-extrabold text-[var(--ink)] hover:text-[var(--accent)]"
                  >
                    {row.name}
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                  </Link>
                  <div className="text-xs font-medium text-[var(--muted)]">
                    @{row.handle} · {row.winRate}% Win Rate
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right tabular-nums">
                  {sortBy === "roi" ? (
                    <>
                      <div className="text-sm font-extrabold text-[var(--yes-ink)]">
                        +{row.roi30d.toFixed(1)}%
                      </div>
                      <div className="text-[10px] font-semibold text-[var(--muted)]">30d ROI</div>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-extrabold text-[var(--gold)]">
                        ${(row.creatorVolUsd / 1000).toFixed(0)}k
                      </div>
                      <div className="text-[10px] font-semibold text-[var(--muted)]">
                        {row.marketsCreated} markets
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setFollowed((p) => ({ ...p, [row.handle]: !p[row.handle] }));
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    isFollowing
                      ? "bg-[var(--surface-2)] text-[var(--ink-2)]"
                      : "bg-[var(--accent-soft)] text-[var(--accent)]"
                  }`}
                >
                  {!isFollowing && <UserPlus className="h-3 w-3" />}
                  {isFollowing ? "Following" : "Follow"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
