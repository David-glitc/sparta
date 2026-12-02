"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Bell, CheckCircle, Flame, TrendingUp, X, Zap } from "@/components/icons";
import { AlertItem } from "@/lib/types";

export function NotificationsDrawer({
  open,
  alerts,
  onClose,
  onMarkAllRead,
}: {
  open: boolean;
  alerts: AlertItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
      <div className="animate-step-in flex h-full w-full max-w-md flex-col bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-extrabold text-[var(--ink)]">Live Notifications</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <CheckCircle className="h-3.5 w-3.5 text-[var(--yes)]" />
              Mark read
            </button>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
              aria-label="Close notifications"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {alerts.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--muted)]">
              You&apos;re all caught up. Live goals, fills, and creator tips will appear here.
            </div>
          ) : (
            alerts.map((a) => (
              <div
                key={a.id}
                className={`squircle-md p-3.5 transition ${
                  a.read
                    ? "bg-[var(--surface-2)]/70"
                    : "bg-[var(--surface-2)] ring-1 ring-[var(--accent)]/25"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      a.type === "goal"
                        ? "bg-[var(--no-soft)] text-[var(--live)]"
                        : a.type === "fill"
                          ? "bg-[var(--yes-soft)] text-[var(--yes)]"
                          : a.type === "forge_live"
                            ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                            : "bg-[var(--accent-soft)] text-[var(--accent)]"
                    }`}
                  >
                    {a.type === "fill" ? (
                      <Zap className="h-4 w-4" />
                    ) : a.type === "forge_live" ? (
                      <Flame className="h-4 w-4" />
                    ) : (
                      <TrendingUp className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink)]">{a.title}</span>
                      {!a.read && <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{a.body}</p>
                    {a.marketId && (
                      <Link
                        href={`/app/market/${encodeURIComponent(a.marketId)}`}
                        onClick={onClose}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent)] hover:underline"
                      >
                        Open Market
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
