"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, Flame, Settings, TrendingUp, X, Zap } from "@/components/icons";
import { type AlertItem } from "@/lib/types";
import { playClickSound } from "@/lib/sound";
import { SportIcon } from "./SportIcons";
import { isRecord } from "@/lib/json-guards";

export interface NotificationPrefs {
  enabled: boolean;
  fills: boolean;
  goals: boolean;
  creators: boolean;
  oddsMoves: boolean;
}

const PREF_KEYS = ["enabled", "fills", "goals", "creators", "oddsMoves"] as const;

/** The saved preferences we recognise; anything else in storage is ignored. */
function pickPrefs(saved: unknown): Partial<NotificationPrefs> {
  if (!isRecord(saved)) return {};
  const out: Partial<NotificationPrefs> = {};
  for (const key of PREF_KEYS) {
    const value = saved[key];
    if (typeof value === "boolean") out[key] = value;
  }
  return out;
}

const DEFAULT_PREFS: NotificationPrefs = {
  enabled: true,
  fills: true,
  goals: true,
  creators: true,
  oddsMoves: true,
};

const PREF_ROWS = [
  { key: "goals", label: "Goals and big moments", desc: "Goals, red cards and full time in games you follow" },
  { key: "fills", label: "Your trades", desc: "Fills, cash-outs and payouts" },
  { key: "oddsMoves", label: "Big price swings", desc: "When a market you hold moves 10¢ or more" },
  { key: "creators", label: "Creators and tips", desc: "New markets from people you follow, tips you receive" },
] as const;

function kindOf(a: AlertItem) {
  switch (a.type) {
    case "goal":
      return { icon: <SportIcon sport="football" size={18} />, tint: "bg-[var(--no-soft)] text-[var(--no-ink)]" };
    case "fill":
      return { icon: <Zap className="h-[18px] w-[18px]" />, tint: "bg-[var(--yes-soft)] text-[var(--yes-ink)]" };
    case "forge_live":
    case "vault_launch":
      return { icon: <Flame className="h-[18px] w-[18px]" />, tint: "bg-[var(--gold-soft)] text-[var(--gold)]" };
    default:
      return { icon: <TrendingUp className="h-[18px] w-[18px]" />, tint: "bg-[var(--accent-soft)] text-[var(--accent)]" };
  }
}

function timeAgo(iso: string) {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m`;
  if (secs < 86_400) return `${Math.floor(secs / 3600)}h`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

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
  const [view, setView] = useState<"list" | "settings">("list");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sparta_notif_prefs_v1");
      if (saved) setPrefs({ ...DEFAULT_PREFS, ...pickPrefs(JSON.parse(saved)) });
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setView("list");
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  if (!open) return null;

  const updatePref = (key: keyof NotificationPrefs) => {
    playClickSound();
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      localStorage.setItem("sparta_notif_prefs_v1", JSON.stringify(next));
    } catch {
      // the choice lasts for this page only
    }
  };

  const enableDeviceAlerts = async () => {
    playClickSound();
    onSendTestAlert?.();
    if (!("Notification" in window)) {
      setPushStatus("This browser can't show alerts. You'll still see them here.");
      return;
    }
    try {
      const perm =
        Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      if (perm === "granted") {
        new Notification("SPARTA alerts are on", { body: "We'll tell you when something big happens.", icon: "/icon.png" });
        setPushStatus("Alerts are on for this device.");
      } else {
        setPushStatus("Alerts are blocked in your browser settings.");
      }
    } catch {
      setPushStatus("Couldn't turn on device alerts. You'll still see them here.");
    }
  };

  const allowed = !prefs.enabled
    ? []
    : alerts.filter((a) => {
        if (a.type === "fill" && !prefs.fills) return false;
        if (a.type === "goal" && !prefs.goals) return false;
        if ((a.type === "forge_live" || a.type === "vault_launch") && !prefs.creators) return false;
        if (a.type === "price_move" && !prefs.oddsMoves) return false;
        return true;
      });
  const unread = allowed.filter((a) => !a.read);
  const shown = filter === "unread" ? unread : allowed;
  const groups = [
    { title: "New", items: shown.filter((a) => !a.read) },
    { title: "Earlier", items: shown.filter((a) => a.read) },
  ].filter((g) => g.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-black/40"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="animate-step-in flex h-full w-full max-w-[420px] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        <div className="flex items-center gap-2 px-5 pb-3 pt-5">
          {view === "settings" && (
            <button
              type="button"
              onClick={() => { setView("list"); }}
              aria-label="Back to notifications"
              className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink)] transition hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft className="h-[18px] w-[18px]" />
            </button>
          )}
          <h2 className="flex-1 text-[20px] font-bold tracking-[-0.01em] text-[var(--ink)]">
            {view === "settings" ? "Notification settings" : "Notifications"}
          </h2>
          {view === "list" && (
            <button
              type="button"
              onClick={() => { setView("settings"); }}
              aria-label="Notification settings"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        {view === "list" ? (
          <>
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5">
              <div role="tablist" className="flex gap-5">
                {(["all", "unread"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={filter === f}
                    onClick={() => { setFilter(f); }}
                    className={`relative pb-3 text-[14px] font-semibold transition ${
                      filter === f ? "text-[var(--ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {f === "all" ? "All" : `Unread${unread.length ? ` (${unread.length})` : ""}`}
                    {filter === f && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[var(--accent)]" />}
                  </button>
                ))}
              </div>
              {unread.length > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="pb-3 text-[13px] font-semibold text-[var(--accent)] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto">
              {!prefs.enabled ? (
                <EmptyState
                  title="Notifications are off"
                  body="Turn them back on to hear about goals and your trades."
                  action={{ label: "Open settings", onClick: () => { setView("settings"); } }}
                />
              ) : groups.length === 0 ? (
                <EmptyState title="You're all caught up" body="Goals, fills and big price moves will show up here." />
              ) : (
                groups.map((g) => (
                  <section key={g.title}>
                    <h3 className="px-5 pb-1 pt-4 text-[13px] font-semibold text-[var(--muted)]">{g.title}</h3>
                    <ul>
                      {g.items.map((a) => {
                        const k = kindOf(a);
                        const row = (
                          <div className="flex gap-3 px-5 py-3">
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${k.tint}`}>
                              {k.icon}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-2">
                                <span className="min-w-0 flex-1 text-[14px] font-semibold leading-snug text-[var(--ink)]">
                                  {a.title}
                                </span>
                                <span className="shrink-0 text-[12px] text-[var(--muted)]">{timeAgo(a.createdAt)}</span>
                              </div>
                              <p className="mt-0.5 text-[14px] leading-snug text-[var(--ink-2)]">{a.body}</p>
                              {a.marketId && (
                                <span className="mt-1.5 inline-block text-[13px] font-semibold text-[var(--accent)]">
                                  View market
                                </span>
                              )}
                            </div>
                            {!a.read && (
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-label="Unread" />
                            )}
                          </div>
                        );
                        return (
                          <li key={a.id} className={a.read ? "" : "bg-[var(--accent-soft)]"}>
                            {a.marketId ? (
                              <Link
                                href={`/app/market/${encodeURIComponent(a.marketId)}`}
                                onClick={onClose}
                                className="block transition hover:bg-[var(--surface-2)]"
                              >
                                {row}
                              </Link>
                            ) : (
                              row
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto border-t border-[var(--border)]">
            <ToggleRow
              label="All notifications"
              desc="Turn everything on or off"
              on={prefs.enabled}
              onToggle={() => { updatePref("enabled"); }}
              divider
            />
            <div className={prefs.enabled ? "" : "pointer-events-none opacity-40"} aria-disabled={!prefs.enabled}>
              {PREF_ROWS.map((r) => (
                <ToggleRow key={r.key} label={r.label} desc={r.desc} on={prefs[r.key]} onToggle={() => { updatePref(r.key); }} />
              ))}
            </div>

            <div className="m-5 rounded-2xl bg-[var(--surface-2)] p-4">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink)]">
                <Bell className="h-4 w-4 text-[var(--accent)]" />
                Alerts on this device
              </div>
              <p className="mt-1 text-[13px] leading-snug text-[var(--muted)]">
                Get a pop-up for goals and fills even when SPARTA isn&apos;t open.
              </p>
              <button
                type="button"
                onClick={enableDeviceAlerts}
                className="mt-3 h-10 rounded-full bg-[var(--accent-2)] px-4 text-[14px] font-semibold text-white transition hover:brightness-110"
              >
                Turn on device alerts
              </button>
              {pushStatus && (
                <p role="status" className="mt-2 text-[13px] text-[var(--ink-2)]">
                  {pushStatus}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  on,
  onToggle,
  divider = false,
}: {
  label: string;
  desc: string;
  on: boolean;
  onToggle: () => void;
  divider?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className={`flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-[var(--surface-2)] ${
        divider ? "border-b border-[var(--border)]" : ""
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[var(--ink)]">{label}</span>
        <span className="block text-[13px] leading-snug text-[var(--muted)]">{desc}</span>
      </span>
      <span
        className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition ${on ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"}`}
      >
        <span
          className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[left] ${
            on ? "left-[21px]" : "left-[3px]"
          }`}
        />
      </span>
    </button>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)]">
        <Bell className="h-5 w-5" />
      </span>
      <p className="mt-4 text-[17px] font-semibold text-[var(--ink)]">{title}</p>
      <p className="mt-1 text-[14px] leading-snug text-[var(--muted)]">{body}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 text-[14px] font-semibold text-[var(--accent)] hover:underline"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
