"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, X } from "@/components/icons";
import { isRecord, ownApiBody } from "@/lib/json-guards";

interface LeaderOrder {
  orderId: string;
  marketQuestion: string;
  side: "buy" | "sell";
  outcome: "yes" | "no";
  price: number;
  createdAt: string;
}

interface LeaderProfile {
  handle: string;
  copiers: number;
  recentOrders: LeaderOrder[];
}

interface CopySheetProps {
  leaderHandle: string;
  followerHandle: string;
  onClose: () => void;
  onSaved: (summary: string) => void;
}

const PER_TRADE = [5, 10, 25, 50];
const BUDGETS = [50, 100, 250, 500];

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "error"; message: string };

function ago(iso: string): string {
  const mins = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins}m`;
  if (mins < 1440) return `${Math.round(mins / 60)}h`;

  return `${Math.round(mins / 1440)}d`;
}

function Chips({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: number[];
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => { onChange(v); }}
          className={`min-h-11 rounded-xl text-sm font-bold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
            value === v
              ? "bg-[var(--ink)] text-[var(--bg)]"
              : "bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]"
          }`}
        >
          ${v}
        </button>
      ))}
    </div>
  );
}

export function CopySheet({ leaderHandle, followerHandle, onClose, onSaved }: CopySheetProps) {
  const [profile, setProfile] = useState<LeaderProfile | null>(null);
  const [perTrade, setPerTrade] = useState(10);
  const [budget, setBudget] = useState(100);
  const [maxPriceCents, setMaxPriceCents] = useState(85);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const dialogRef = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    opener.current = document.activeElement;
    dialogRef.current?.querySelector<HTMLElement>("[role=radio][aria-checked=true]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      (opener.current as HTMLElement | null)?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    let live = true;
    fetch(`/api/copy/leaders/${encodeURIComponent(leaderHandle)}`)
      .then((r) => (r.ok ? r.json() : null))
      // Our own /api/copy/leaders response; an error body has no handle.
      .then((p) => {
        if (live) setProfile(isRecord(p) && typeof p.handle === "string" ? (p as unknown as LeaderProfile) : null);
      })
      .catch(() => {
        if (live) setProfile(null);
      });

    return () => {
      live = false;
    };
  }, [leaderHandle]);

  const copies = Math.floor(budget / perTrade);

  const start = async () => {
    setSave({ kind: "saving" });
    try {
      const res = await fetch("/api/copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followerHandle, leaderHandle, perTradeUsd: perTrade, budgetUsd: budget, maxPrice: maxPriceCents / 100 }),
      });
      const json = ownApiBody<{ error: string }>(await res.json());
      if (!res.ok) {
        setSave({ kind: "error", message: json.error ?? "Couldn't start copying. Try again." });
        return;
      }
      onSaved(`$${perTrade} per pick · up to ${copies} copies`);
    } catch {
      setSave({ kind: "error", message: "You're offline. Check your connection and try again." });
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 sm:items-center" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-sheet-title"
        onClick={(e) => { e.stopPropagation(); }}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="copy-sheet-title" className="text-lg font-extrabold text-[var(--ink)]">
              Copy @{leaderHandle}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)] tabular-nums">
              When @{leaderHandle} buys, you buy too.{" "}
              {profile && profile.copiers > 0 && `${profile.copiers} ${profile.copiers === 1 ? "person copies" : "people copy"} them.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <section aria-label="Recent picks" className="mt-4">
          <h3 className="text-xs font-bold text-[var(--muted)]">Recent picks</h3>
          {profile && profile.recentOrders.length > 0 ? (
            <ul className="mt-2 divide-y divide-[var(--surface-3)] rounded-2xl bg-[var(--surface-2)]">
              {profile.recentOrders.slice(0, 3).map((o) => (
                <li key={o.orderId} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <span className="min-w-0 truncate font-semibold text-[var(--ink)]">{o.marketQuestion}</span>
                  <span className="shrink-0 font-bold tabular-nums">
                    <span aria-hidden="true" className={`mr-1 inline-block h-2 w-2 rounded-full ${o.outcome === "yes" ? "bg-[var(--yes)]" : "bg-[var(--no)]"}`} />
                    <span className="text-[var(--ink)]">
                      {o.side === "sell" ? "Sold " : ""}
                      {o.outcome.toUpperCase()}
                    </span>
                    <span className="text-[var(--ink-2)]"> {Math.round(o.price * 100)}¢ · {ago(o.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-2xl bg-[var(--surface-2)] px-3.5 py-3 text-xs text-[var(--ink-2)]">
              {profile ? "No picks yet. You'll copy their next one." : "…"}
            </p>
          )}
        </section>

        <div className="mt-5 space-y-4">
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-bold text-[var(--ink)]">Amount per pick</span>
              <span className="text-xs text-[var(--muted)]">Spent each time they buy</span>
            </div>
            <Chips label="Amount per pick" values={PER_TRADE} value={perTrade} onChange={setPerTrade} />
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-bold text-[var(--ink)]">Total budget</span>
              <span className="text-xs text-[var(--muted)]">Copying stops when it&apos;s used</span>
            </div>
            <Chips label="Total budget" values={BUDGETS} value={budget} onChange={(b) => { setBudget(Math.max(b, perTrade)); }} />
          </div>

          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label htmlFor="copy-max-price" className="text-sm font-bold text-[var(--ink)]">
                Skip picks that cost more than
              </label>
              <span className="text-sm font-extrabold tabular-nums text-[var(--ink)]">{maxPriceCents}¢</span>
            </div>
            <input
              id="copy-max-price"
              type="range"
              min={5}
              max={99}
              value={maxPriceCents}
              onChange={(e) => { setMaxPriceCents(Number(e.target.value)); }}
              aria-describedby="copy-max-price-hint"
              className="h-11 w-full accent-[var(--accent)]"
            />
            <p id="copy-max-price-hint" className="text-xs text-[var(--muted)]">
              A {maxPriceCents}¢ share pays $1 if right, so you&apos;d win {100 - maxPriceCents}¢ per share. Prices can move between their buy and yours.
            </p>
          </div>
        </div>

        <div className="sticky bottom-0 -mx-5 -mb-5 mt-5 border-t border-[var(--surface-3)] bg-[var(--surface)] px-5 pb-5 pt-3">
        <p className="rounded-2xl bg-[var(--surface-2)] px-3.5 py-3 text-xs text-[var(--ink-2)] tabular-nums">
          You&apos;ll copy up to <strong className="text-[var(--ink)]">{copies} picks</strong> at ${perTrade} each, ${budget} in total. Only
          new buys are copied, not sells. Copies run in practice mode until wallet signing is live.
        </p>

        {save.kind === "error" && (
          <p role="alert" className="mt-3 text-sm font-semibold text-[var(--no)]">
            {save.message}
          </p>
        )}

        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--ink)] hover:bg-[var(--surface-3)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={start}
            disabled={save.kind === "saving"}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] text-sm font-bold text-white hover:brightness-110 disabled:opacity-60"
          >
            <Copy className="h-4 w-4" />
            {save.kind === "saving" ? "Starting…" : "Start Copying"}
          </button>
        </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
