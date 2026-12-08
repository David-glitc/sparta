"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Pause, Play, X } from "@/components/icons";
import { ownArrayField } from "@/lib/json-guards";

interface CopyFollowView {
  id: string;
  leaderHandle: string;
  perTradeUsd: number;
  budgetUsd: number;
  maxPrice: number;
  status: "active" | "paused" | "stopped";
  spentUsd: number;
  fills: number;
}

interface CopyFill {
  id: string;
  leaderHandle: string;
  marketId: string;
  marketQuestion: string;
  outcome: "yes" | "no";
  status: "filled" | "skipped";
  amountUsd: number;
  price: number;
  reason: string | null;
  createdAt: string;
}

type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready"; follows: CopyFollowView[]; fills: CopyFill[] };

export function CopyingPanel({ followerHandle, refreshKey }: { followerHandle: string; refreshKey: number }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/copy?follower=${encodeURIComponent(followerHandle)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const json: unknown = await res.json();
      const follows = ownArrayField<CopyFollowView>(json, "follows");
      const fills = ownArrayField<CopyFill>(json, "recentFills");
      if (!follows || !fills) throw new Error("unexpected /api/copy body");
      setLoad({ kind: "ready", follows, fills });
    } catch {
      setLoad({ kind: "error" });
    }
  }, [followerHandle]);

  useEffect(() => {
    void refresh();
  }, [refresh, refreshKey]);

  const setStatus = async (id: string, status: CopyFollowView["status"]) => {
    setBusyId(id);
    try {
      await fetch(`/api/copy/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followerHandle, status }),
      });
      await refresh();
    } finally {
      setBusyId(null);
    }
  };

  if (load.kind === "loading") {
    return <div className="gloss-card squircle-lg h-24 animate-pulse" aria-busy="true" aria-label="Loading copy trading" />;
  }
  if (load.kind === "error") {
    return (
      <div className="gloss-card squircle-lg flex items-center justify-between gap-3 p-4 text-sm">
        <span className="text-[var(--ink-2)]">Couldn&apos;t load who you copy.</span>
        <button type="button" onClick={refresh} className="min-h-11 rounded-full px-4 font-bold text-[var(--accent)] hover:bg-[var(--accent-soft)]">
          Try Again
        </button>
      </div>
    );
  }
  if (load.follows.length === 0) return null;

  return (
    <section aria-labelledby="copying-title" className="gloss-card squircle-lg p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Copy className="h-4 w-4 text-[var(--accent)]" />
        <h2 id="copying-title" className="text-base font-extrabold text-[var(--ink)]">
          Copying
        </h2>
        <span className="text-xs text-[var(--muted)]">Practice mode</span>
      </div>

      <ul className="mt-3 space-y-3">
        {load.follows.map((f) => {
          const used = Math.min(1, f.spentUsd / f.budgetUsd);
          const paused = f.status === "paused";

          return (
            <li key={f.id} className="rounded-2xl bg-[var(--surface-2)] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/u/${encodeURIComponent(f.leaderHandle)}`} className="text-sm font-bold text-[var(--ink)] hover:underline">
                    @{f.leaderHandle}
                  </Link>
                  <div className="text-xs text-[var(--ink-2)] tabular-nums">
                    ${f.perTradeUsd} per pick · up to {Math.round(f.maxPrice * 100)}¢ · {f.fills} copied
                    {paused && <span className="font-bold text-[var(--ink)]"> · Paused</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => setStatus(f.id, paused ? "active" : "paused")}
                    aria-label={paused ? `Resume copying @${f.leaderHandle}` : `Pause copying @${f.leaderHandle}`}
                    title={paused ? "Start copying their new picks again" : "Stop copying new picks for now"}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-3)] disabled:opacity-50"
                  >
                    {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    {paused ? "Resume" : "Pause"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === f.id}
                    onClick={() => setStatus(f.id, "stopped")}
                    aria-label={`Stop copying @${f.leaderHandle}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--ink)] hover:bg-[var(--surface-3)] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                    Stop
                  </button>
                </div>
              </div>
              <div className="mt-2.5">
                <div
                  className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-3)]"
                  role="progressbar"
                  aria-label={`Budget used for @${f.leaderHandle}`}
                  aria-valuemin={0}
                  aria-valuemax={f.budgetUsd}
                  aria-valuenow={f.spentUsd}
                >
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${used * 100}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-[var(--ink-2)] tabular-nums">
                  ${f.spentUsd.toFixed(2)} of ${f.budgetUsd} used
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {load.fills.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-bold text-[var(--muted)]">Latest copies</h3>
          <ul className="mt-1.5 divide-y divide-[var(--surface-3)]">
            {load.fills.slice(0, 6).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <div className="min-w-0">
                  <Link href={`/app/market/${encodeURIComponent(c.marketId)}`} className="block truncate font-semibold text-[var(--ink)] hover:underline">
                    {c.marketQuestion}
                  </Link>
                  <span className="text-[var(--muted)]">
                    from @{c.leaderHandle}
                    {c.status === "skipped" && c.reason ? ` · Skipped: ${c.reason}` : ""}
                  </span>
                </div>
                {c.status === "filled" ? (
                  <span className="shrink-0 font-bold tabular-nums">
                    <span aria-hidden="true" className={`mr-1 inline-block h-2 w-2 rounded-full ${c.outcome === "yes" ? "bg-[var(--yes)]" : "bg-[var(--no)]"}`} />
                    <span className="text-[var(--ink)]">{c.outcome.toUpperCase()}</span>
                    <span className="text-[var(--ink-2)]"> ${c.amountUsd} @ {Math.round(c.price * 100)}¢</span>
                  </span>
                ) : (
                  <span className="shrink-0 font-bold text-[var(--muted)]">Skipped</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
