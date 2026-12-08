"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Award as Trophy, UserPlus, Zap } from "@/components/icons";
import { playClickSound } from "@/lib/sound";
import { ownArrayField } from "@/lib/json-guards";
import type { CreatorAccrual, Market, SocialPost } from "@/lib/types";

interface LiveOrderItem {
  id: string;
  marketId: string;
  marketQuestion?: string;
  amountUsd: number;
  creatorHandle: string;
  creatorFeeUsd: number;
  createdAt?: string;
}

interface LeaderRow {
  handle: string;
  name: string;
  tradeCount: number;
  volumeUsd: number;
  marketsTouched: Set<string>;
  postsCount: number;
  likes: number;
  accruedUsd: number;
  claimableUsd: number;
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function LeaderboardView({
  posts: initialPosts = [],
  accruals: initialAccruals = [],
}: {
  posts?: SocialPost[];
  markets?: Market[];
  accruals?: CreatorAccrual[];
}) {
  const [sortBy, setSortBy] = useState<"fees" | "volume" | "predictors">("fees");
  const [followed, setFollowed] = useState<Partial<Record<string, boolean>>>({});
  const [posts, setPosts] = useState<SocialPost[]>(initialPosts);
  const [accruals, setAccruals] = useState<CreatorAccrual[]>(initialAccruals);
  const [orders, setOrders] = useState<LiveOrderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (initialPosts.length > 0) setPosts(initialPosts);
  }, [initialPosts]);

  useEffect(() => {
    if (initialAccruals.length > 0) setAccruals(initialAccruals);
  }, [initialAccruals]);

  useEffect(() => {
    let active = true;
    const reqs: Promise<void>[] = [
      fetch("/api/orders", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const list = ownArrayField<LiveOrderItem>(d, "orders");
          if (active && list) setOrders(list);
        })
        .catch(() => {}),
    ];

    if (initialPosts.length === 0) {
      reqs.push(
        fetch("/api/feed", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (!active) return;
            const feedPosts = ownArrayField<SocialPost>(d, "posts");
            const feedAccruals = ownArrayField<CreatorAccrual>(d, "accruals");
            if (feedPosts) setPosts(feedPosts);
            if (feedAccruals) setAccruals(feedAccruals);
          })
          .catch(() => {})
      );
    }

    void Promise.all(reqs).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [initialPosts.length]);

  const leaders = useMemo(() => {
    const map = new Map<string, LeaderRow>();

    const ensure = (rawHandle: string, name?: string) => {
      const handle = rawHandle.replace(/^@/, "").trim().toLowerCase();
      if (!handle) return null;
      let row = map.get(handle);
      if (!row) {
        row = {
          handle,
          name: name?.trim() || handle,
          tradeCount: 0,
          volumeUsd: 0,
          marketsTouched: new Set<string>(),
          postsCount: 0,
          likes: 0,
          accruedUsd: 0,
          claimableUsd: 0,
        };
        map.set(handle, row);
      } else if (name && row.name === row.handle) {
        row.name = name.trim();
      }
      return row;
    };

    // Real D1 user posts only (never ESPN wire items)
    for (const post of posts) {
      if (post.newsCard || post.id.startsWith("news-")) continue;
      const row = ensure(post.authorHandle, post.authorName);
      if (!row) continue;
      row.postsCount += 1;
      row.likes += post.likes || 0;
      for (const mid of post.taggedMarketIds) {
        row.marketsTouched.add(mid);
      }
    }

    // Real D1 orders strictly from /api/orders
    for (const ord of orders) {
      if (!ord.creatorHandle) continue;
      const row = ensure(ord.creatorHandle);
      if (!row) continue;
      row.tradeCount += 1;
      row.volumeUsd = Number((row.volumeUsd + (ord.amountUsd || 0)).toFixed(2));
      row.accruedUsd = Number((row.accruedUsd + (ord.creatorFeeUsd || 0)).toFixed(4));
      if (ord.marketId) row.marketsTouched.add(ord.marketId);
    }

    // Real creator accruals aggregated per market from D1 — sum across all markets per creator
    const accrualByHandle = new Map<string, { volume: number; accrued: number; claimable: number; markets: number }>();
    for (const acc of accruals) {
      const handle = acc.creatorHandle.replace(/^@/, "").trim().toLowerCase();
      if (!handle) continue;
      const cur = accrualByHandle.get(handle) ?? { volume: 0, accrued: 0, claimable: 0, markets: 0 };
      cur.volume += acc.takerVolumeUsd || 0;
      cur.accrued += acc.accruedUsd || 0;
      if (acc.state === "payable") cur.claimable += acc.accruedUsd || 0;
      cur.markets += 1;
      accrualByHandle.set(handle, cur);

      const row = ensure(acc.creatorHandle);
      if (row && acc.marketId) row.marketsTouched.add(acc.marketId);
    }

    for (const [handle, totals] of accrualByHandle.entries()) {
      const row = ensure(handle);
      if (!row) continue;
      row.accruedUsd = Number(Math.max(row.accruedUsd, totals.accrued).toFixed(4));
      row.claimableUsd = Number(totals.claimable.toFixed(4));
      row.volumeUsd = Number(Math.max(row.volumeUsd, totals.volume).toFixed(2));
      if (row.tradeCount === 0 && totals.markets > 0) row.tradeCount = totals.markets;
    }

    return Array.from(map.values())
      .filter((r) => r.tradeCount > 0 || r.postsCount > 0 || r.volumeUsd > 0 || r.accruedUsd > 0)
      .sort((a, b) =>
        sortBy === "fees"
          ? b.claimableUsd - a.claimableUsd || b.accruedUsd - a.accruedUsd || b.volumeUsd - a.volumeUsd
          : sortBy === "volume"
            ? b.volumeUsd - a.volumeUsd || b.claimableUsd - a.claimableUsd || b.tradeCount - a.tradeCount
            : b.postsCount - a.postsCount || b.likes - a.likes || b.tradeCount - a.tradeCount
      );
  }, [posts, accruals, orders, sortBy]);

  const totalLiveVolume = useMemo(() => {
    const orderVol = orders.reduce((sum, o) => sum + (o.amountUsd || 0), 0);
    const accrualVol = accruals.reduce((sum, a) => sum + (a.takerVolumeUsd || 0), 0);
    return Math.max(orderVol, accrualVol);
  }, [orders, accruals]);

  const totalClaimableFees = useMemo(
    () => accruals.reduce((sum, a) => sum + (a.state === "payable" ? a.accruedUsd || 0 : 0), 0),
    [accruals]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[var(--gold)]" />
            <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[var(--ink)]">
              Leaderboard
            </h1>
          </div>
          <p className="mt-0.5 text-xs font-medium text-[var(--muted)] tabular-nums">
            Live D1 ledger · $
            {totalClaimableFees.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            claimable creator fees · $
            {totalLiveVolume.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            verified volume
          </p>
        </div>
        <div className="flex rounded-full bg-[var(--surface-2)] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("fees");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "fees" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            Claimable Fees
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("volume");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "volume" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            By Volume
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setSortBy("predictors");
            }}
            className={`rounded-full px-3.5 py-1.5 transition ${
              sortBy === "predictors" ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)]"
            }`}
          >
            By Activity
          </button>
        </div>
      </div>

      {/* Crisp live-data notice banner when few real trades exist yet */}
      {!loading && orders.length < 3 && (
        <div className="gloss-card squircle-md flex flex-wrap items-center justify-between gap-3 border-[var(--accent)]/25 bg-[var(--accent-soft)]/45 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[var(--ink)]">
              100% Live Devnet &amp; D1 Rankings — Zero Synthetic Profiles
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">
              Every row below reflects real recorded D1 orders and published predictor takes. Place a live trade or publish a take to climb the board.
            </p>
          </div>
          <Link
            href="/app"
            className="gloss-cta inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold"
          >
            <Zap className="h-3.5 w-3.5" />
            Explore Live Markets
          </Link>
        </div>
      )}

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
        <div className="gloss-card squircle-md p-10 text-center">
          <Trophy className="mx-auto h-8 w-8 text-[var(--gold)] opacity-80" />
          <h2 className="mt-3 text-base font-extrabold text-[var(--ink)]">
            No live trades or takes recorded yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[var(--muted)]">
            SPARTA ranks verified accounts strictly from live Solana Devnet orders and D1 predictor posts. Be the first on the board.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/app"
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
            >
              <Zap className="h-3.5 w-3.5" />
              Trade Live Markets
            </Link>
            <Link
              href="/app?tab=create"
              className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-[var(--ink)]"
            >
              Launch a Market
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {leaders.map((row, idx) => {
            const isFollowing = Boolean(followed[row.handle]);
            const marketCount = row.marketsTouched.size;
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
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-extrabold text-white">
                    {initialsFor(row.name)}
                  </div>
                  <div>
                    <Link
                      href={`/u/${encodeURIComponent(row.handle)}`}
                      className="inline-flex items-center gap-1 text-sm font-extrabold text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {row.name}
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                    </Link>
                    <div className="text-xs font-medium text-[var(--muted)] tabular-nums">
                      @{row.handle} · {row.tradeCount} trade{row.tradeCount === 1 ? "" : "s"} ·{" "}
                      {row.postsCount} take{row.postsCount === 1 ? "" : "s"} · {marketCount} market
                      {marketCount === 1 ? "" : "s"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right tabular-nums">
                    {sortBy === "fees" ? (
                      <>
                        <div className="text-sm font-extrabold text-[var(--yes-ink)]">
                          $
                          {(row.claimableUsd > 0 ? row.claimableUsd : row.accruedUsd).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.claimableUsd > 0 ? "claimable" : "vesting"} · $
                          {row.volumeUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })} vol
                        </div>
                      </>
                    ) : sortBy === "volume" ? (
                      <>
                        <div className="text-sm font-extrabold text-[var(--ink)]">
                          $
                          {row.volumeUsd.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.tradeCount} fill{row.tradeCount === 1 ? "" : "s"}
                          {row.accruedUsd > 0 ? ` · $${row.accruedUsd.toFixed(2)} fees` : ""}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-extrabold text-[var(--yes-ink)]">
                          {row.postsCount} take{row.postsCount === 1 ? "" : "s"}
                        </div>
                        <div className="text-[10px] font-semibold text-[var(--muted)]">
                          {row.likes} like{row.likes === 1 ? "" : "s"} · {marketCount} market
                          {marketCount === 1 ? "" : "s"}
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
