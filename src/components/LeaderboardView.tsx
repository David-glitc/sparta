"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Award as Trophy, UserPlus } from "@/components/icons";
import { PackAvatar } from "./AvatarPacks";
import { playClickSound } from "@/lib/sound";
import type { CreatorAccrual, Market, SocialPost } from "@/lib/types";

interface LiveOrderItem {
  id: string;
  marketId: string;
  amountUsd: number;
  creatorHandle: string;
  creatorFeeUsd: number;
}

interface LeaderRow {
  handle: string;
  name: string;
  avatarId: string;
  postsCount: number;
  likes: number;
  brierScore?: number;
  creatorVolUsd: number;
  accruedUsd: number;
  marketsCreated: number;
}

const AVATAR_IDS = ["av-1", "av-2", "av-3", "av-4", "av-5"];

function avatarForHandle(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) >>> 0;
  }
  return AVATAR_IDS[hash % AVATAR_IDS.length];
}

export function LeaderboardView({
  posts: initialPosts = [],
  markets: initialMarkets = [],
  accruals: initialAccruals = [],
}: {
  posts?: SocialPost[];
  markets?: Market[];
  accruals?: CreatorAccrual[];
}) {
  const [sortBy, setSortBy] = useState<"engagement" | "creators">("creators");
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [posts, setPosts] = useState<SocialPost[]>(initialPosts);
  const [markets, setMarkets] = useState<Market[]>(initialMarkets);
  const [accruals, setAccruals] = useState<CreatorAccrual[]>(initialAccruals);
  const [orders, setOrders] = useState<LiveOrderItem[]>([]);
  const [loading, setLoading] = useState(initialPosts.length === 0 && initialMarkets.length === 0);

  useEffect(() => {
    if (initialPosts.length > 0) setPosts(initialPosts);
  }, [initialPosts]);

  useEffect(() => {
    if (initialMarkets.length > 0) setMarkets(initialMarkets);
  }, [initialMarkets]);

  useEffect(() => {
    if (initialAccruals.length > 0) setAccruals(initialAccruals);
  }, [initialAccruals]);

  useEffect(() => {
    let active = true;
    const reqs: Promise<void>[] = [
      fetch("/api/orders")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && Array.isArray(d?.orders)) setOrders(d.orders);
        })
        .catch(() => {}),
    ];

    if (initialPosts.length === 0 && initialMarkets.length === 0) {
      reqs.push(
        fetch("/api/feed")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!active || !d) return;
            if (Array.isArray(d.posts)) setPosts(d.posts);
            if (Array.isArray(d.markets)) setMarkets(d.markets);
            if (Array.isArray(d.accruals)) setAccruals(d.accruals);
          })
          .catch(() => {})
      );
    }

    Promise.all(reqs).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [initialPosts.length, initialMarkets.length]);

  const leaders = useMemo<LeaderRow[]>(() => {
    const map = new Map<string, LeaderRow>();

    const ensure = (rawHandle: string, name?: string) => {
      const handle = rawHandle.replace(/^@/, "").toLowerCase();
      if (!handle) return null;
      let row = map.get(handle);
      if (!row) {
        row = {
          handle,
          name: name || handle,
          avatarId: avatarForHandle(handle),
          postsCount: 0,
          likes: 0,
          creatorVolUsd: 0,
          accruedUsd: 0,
          marketsCreated: 0,
        };
        map.set(handle, row);
      } else if (name && row.name === row.handle) {
        row.name = name;
      }
      return row;
    };

    for (const post of posts) {
      const row = ensure(post.authorHandle, post.authorName);
      if (!row) continue;
      row.postsCount += 1;
      row.likes += post.likes ?? 0;
      if (typeof post.brierScore === "number") {
        row.brierScore =
          row.brierScore === undefined
            ? post.brierScore
            : Number(((row.brierScore + post.brierScore) / 2).toFixed(2));
      }
    }

    for (const mk of markets) {
      const row = ensure(mk.creatorHandle);
      if (!row) continue;
      row.marketsCreated += 1;
      row.creatorVolUsd += mk.volume24h ?? 0;
    }

    for (const acc of accruals) {
      const row = ensure(acc.creatorHandle);
      if (!row) continue;
      row.accruedUsd += acc.accruedUsd ?? 0;
      row.creatorVolUsd = Math.max(row.creatorVolUsd, acc.takerVolumeUsd ?? 0);
    }

    for (const ord of orders) {
      if (!ord.creatorHandle) continue;
      const row = ensure(ord.creatorHandle);
      if (!row) continue;
      row.creatorVolUsd += ord.amountUsd ?? 0;
      row.accruedUsd += ord.creatorFeeUsd ?? 0;
    }

    return Array.from(map.values()).sort((a, b) =>
      sortBy === "creators"
        ? b.creatorVolUsd - a.creatorVolUsd || b.marketsCreated - a.marketsCreated
        : b.likes - a.likes || b.postsCount - a.postsCount
    );
  }, [posts, markets, accruals, orders, sortBy]);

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
              setSortBy("creators");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "creators" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            Top Creators
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("engagement");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "engagement" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            Top Predictors
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="gloss-card squircle-md flex items-center gap-3 p-4">
              <div className="skeleton-shimmer h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <div className="skeleton-shimmer h-3.5 w-36 rounded-full" />
                <div className="skeleton-shimmer h-2.5 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : leaders.length === 0 ? (
        <div className="gloss-card squircle-md p-8 text-center text-xs font-semibold text-[var(--muted)]">
          No live predictor activity recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {leaders.map((row, idx) => {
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
                      @{row.handle} · {row.postsCount} take{row.postsCount === 1 ? "" : "s"}
                      {row.brierScore !== undefined ? ` · Brier ${row.brierScore.toFixed(2)}` : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right tabular-nums">
                    {sortBy === "creators" ? (
                      <>
                        <div className="text-sm font-extrabold text-[var(--gold)]">
                          ${row.creatorVolUsd >= 1000
                            ? `${(row.creatorVolUsd / 1000).toFixed(1)}k`
                            : row.creatorVolUsd.toFixed(0)}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.marketsCreated} market{row.marketsCreated === 1 ? "" : "s"}
                          {row.accruedUsd > 0 ? ` · $${row.accruedUsd.toFixed(2)} fees` : ""}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-extrabold text-[var(--yes-ink)]">
                          {row.likes} likes
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.postsCount} live take{row.postsCount === 1 ? "" : "s"}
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
      )}
    </div>
  );
}
