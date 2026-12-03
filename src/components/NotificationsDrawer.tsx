"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bell, CheckCircle as CheckCheck, Flame, Sliders as SlidersHorizontal, TrendingUp, X, Zap } from "@/components/icons";
import { AlertItem } from "@/lib/types";
import { playClickSound } from "@/lib/sound";

export interface NotificationPrefs {
  enabled: boolean;
  fills: boolean;
  goals: boolean;
  creators: boolean;
  oddsMoves: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  enabled: true,
  fills: true,
  goals: true,
  creators: true,
  oddsMoves: true,
};

export function NotificationsDrawer({
  open,
  alerts,
  onClose,
  onMarkAllRead,
  onSendTestAlert,
}: {
  open: boolean;
  alerts: AlertItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSendTestAlert?: () => void;
}) {
  const [showSettings, setShowSettings] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sparta_notif_prefs_v1");
      if (saved) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(saved) });
    } catch {
      // ignore
    }
  }, []);

  if (!open) return null;

  const updatePref = (key: keyof NotificationPrefs) => {
    playClickSound();
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      localStorage.setItem("sparta_notif_prefs_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const visibleAlerts = !prefs.enabled
    ? []
    : alerts.filter((a) => {
        if (a.type === "fill" && !prefs.fills) return false;
        if (a.type === "goal" && !prefs.goals) return false;
        if ((a.type === "forge_live" || a.type === "vault_launch") && !prefs.creators) return false;
        if (a.type === "price_move" && !prefs.oddsMoves) return false;
        return true;
      });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
      <div className="animate-step-in flex h-full w-full max-w-md flex-col bg-[var(--surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-extrabold text-[var(--ink)]">Notifications</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                playClickSound();
                setShowSettings(!showSettings);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                showSettings
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Filters
            </button>
            <button
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              <CheckCheck className="h-3.5 w-3.5 text-[var(--yes-ink)]" />
              Read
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

        {/* 1-Click Test Push & Browser Notification Activation Strip */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/50 px-5 py-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-[var(--ink)]">Live Push Alerts</div>
            <div className="truncate text-[10px] font-semibold text-[var(--muted)]">
              {pushStatus || "Test browser & in-app match alerts"}
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              playClickSound();
              onSendTestAlert?.();
              if (typeof window !== "undefined" && "Notification" in window) {
                try {
                  let perm = Notification.permission;
                  if (perm === "default") {
                    perm = await Notification.requestPermission();
                  }
                  if (perm === "granted") {
                    new Notification("SPARTA Live Match Alert", {
                      body: "Bukayo Saka scored! Arsenal YES jumped +11¢ → 74¢",
                      icon: "/icon.png",
                    });
                    setPushStatus("Test push delivered ✓");
                  } else {
                    setPushStatus("In-app alert sent (browser push blocked)");
                  }
                } catch {
                  setPushStatus("In-app test alert delivered ✓");
                }
              } else {
                setPushStatus("In-app test alert delivered ✓");
              }
            }}
            className="shrink-0 rounded-lg bg-[#4F7DF3] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#3B6AE6]"
          >
            Send Test Push
          </button>
        </div>

        {/* Granular Notification Type Restrictions */}
        {showSettings && (
          <div className="space-y-2.5 border-b border-[var(--border)] bg-[var(--surface-2)]/60 px-5 py-4">
            {(
              [
                { key: "enabled", label: "All Notifications", desc: "Master switch for alerts" },
                { key: "fills", label: "Trades & Payouts", desc: "Instant fills, cash-outs & settlements" },
                { key: "goals", label: "Live Match Goals", desc: "Goals, red cards & full-time whistles" },
                { key: "creators", label: "Creator Markets & Tips", desc: "New markets & incoming tips" },
                { key: "oddsMoves", label: "Odds Swings (±10¢)", desc: "Major live probability shifts" },
              ] as const
            ).map((row) => {
              const on = prefs[row.key];
              return (
                <div key={row.key} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--ink)]">{row.label}</div>
                    <div className="truncate text-[11px] text-[var(--muted)]">{row.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updatePref(row.key)}
                    className={`h-5 w-9 shrink-0 rounded-full transition ${
                      on ? "bg-[var(--yes)]" : "bg-[var(--surface-3)]"
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 translate-y-0.5 rounded-full bg-white shadow transition ${
                        on ? "translate-x-4" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {!prefs.enabled ? (
            <div className="py-12 text-center text-xs font-semibold text-[var(--muted)]">
              Notifications are muted. Re-enable them in Filters above.
            </div>
          ) : visibleAlerts.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--muted)]">
              You&apos;re all caught up.
            </div>
          ) : (
            visibleAlerts.map((a) => (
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
                          ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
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
                      <span className="truncate text-xs font-extrabold text-[var(--ink)]">{a.title}</span>
                      {!a.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />}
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
