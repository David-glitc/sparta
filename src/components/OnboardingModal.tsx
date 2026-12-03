"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "@/components/icons";
import type { SportKey } from "@/lib/types";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import type { AuthUser } from "./AuthModal";
import { SportIllustration } from "./ClubBadge";

/** Fired on window by AppShell once onboarding completes; detail is the OnboardingProfile. */
export const ONBOARDED_EVENT = "sparta:onboarded";

export function onboardedUser(profile: { handle: string }): AuthUser {
  const handle = profile.handle || "sparta_trader";
  return {
    displayName: handle,
    handle,
    authMethod: "google",
    walletAddress: "7xSP...9kR2",
    avatarInitials: handle.slice(0, 2).toUpperCase(),
  };
}

export interface OnboardingProfile {
  handle: string;
  avatarId: string;
  favoriteSports: string[];
  experience: string;
  platforms: string[];
  completedAt: string;
}

const SPORTS: { label: string; sport: Exclude<SportKey, "all"> }[] = [
  { label: "Football", sport: "football" },
  { label: "NBA", sport: "basketball" },
  { label: "Formula 1", sport: "motorsport" },
  { label: "Tennis", sport: "tennis" },
  { label: "UFC", sport: "esports" },
];

const LEVELS = [
  { id: "first-timer", title: "I'm new to this", hint: "We'll explain prices and payouts as you go." },
  { id: "weekend", title: "I bet on match days", hint: "Quick picks on the games you watch." },
  { id: "sharp", title: "I trade most days", hint: "Limit orders, odds moves and fast fills." },
];

const HANDLE_RE = /^[a-z0-9_]{2,24}$/;

export function OnboardingModal({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: (profile: OnboardingProfile) => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [handle, setHandle] = useState("");
  const [avatarId, setAvatarId] = useState("av-1");
  const [favoriteSports, setFavoriteSports] = useState<string[]>(["Football"]);
  const [experience, setExperience] = useState("weekend");
  const titleId = useId();
  const handleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && step === 1) handleRef.current?.focus();
  }, [open, step]);

  // Real counts from the feed, so the "live now" nudge is never invented.
  const [games, setGames] = useState<Partial<Record<string, { live: number; upcoming: number }>>>({});
  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch("/api/feed")
      .then((r) => (r.ok ? r.json() : null))
      .then((feed: { matches?: { sport: string; status: string }[] } | null) => {
        if (!alive || !feed?.matches) return;
        const next: Record<string, { live: number; upcoming: number }> = {};
        for (const m of feed.matches) {
          const c = (next[m.sport] ??= { live: 0, upcoming: 0 });
          if (m.status === "live") c.live += 1;
          else if (m.status === "upcoming") c.upcoming += 1;
        }
        setGames(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open]);
  const liveTotal = Object.values(games).reduce((n, g) => n + (g?.live ?? 0), 0);

  if (!open) return null;

  const cleanHandle = handle.replace(/^@/, "").trim().toLowerCase();
  const handleOk = HANDLE_RE.test(cleanHandle);
  const handleHint =
    cleanHandle.length === 0
      ? "Letters, numbers and _. You can change it later."
      : handleOk
        ? "Looks good."
        : "Use 2–24 lowercase letters, numbers or _.";

  const toggleSport = (label: string) =>
    setFavoriteSports((list) => (list.includes(label) ? list.filter((x) => x !== label) : [...list, label]));

  const finish = () => {
    const profile: OnboardingProfile = {
      handle: cleanHandle,
      avatarId,
      favoriteSports: favoriteSports.length ? favoriteSports : ["Football"],
      experience,
      platforms: [],
      completedAt: new Date().toISOString(),
    };
    // Saving the answers is best-effort; the user never waits on it.
    fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
      keepalive: true,
    }).catch(() => {});
    onComplete(profile);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-fill-pop relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:max-w-[440px] sm:rounded-[28px]"
      >
        <div className="flex items-center gap-3 px-6 pt-5">
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {[1, 2].map((n) => (
              <span
                key={n}
                className={`h-1 flex-1 rounded-full ${n <= step ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 pb-2 pt-3">
          {step === 1 ? (
            <>
              <p className="text-[13px] font-semibold text-[var(--muted)]">Step 1 of 2</p>
              <h2 id={titleId} className="mt-1 text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-[var(--ink)]">
                Make it yours
              </h2>
              <p className="mt-2 text-[15px] leading-[1.5] text-[var(--ink-2)]">
                Pick a picture and a name. This is how other fans see you.
              </p>
              {liveTotal > 0 && (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-[13px] font-semibold text-[var(--ink-2)]">
                  <span className="live-dot h-2 w-2 rounded-full bg-[var(--live)]" />
                  {liveTotal} {liveTotal === 1 ? "game is" : "games are"} live right now
                </p>
              )}

              <fieldset className="mt-6">
                <legend className="text-[13px] font-semibold text-[var(--ink)]">Picture</legend>
                <div className="mt-3 flex justify-between gap-2">
                  {DEFAULT_AVATAR_PACKS.map((av, i) => {
                    const selected = avatarId === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarId(av.id)}
                        aria-pressed={selected}
                        aria-label={`Picture ${i + 1}`}
                        className={`relative rounded-full p-[3px] transition ${
                          selected ? "ring-2 ring-[var(--accent)]" : "ring-1 ring-transparent hover:ring-[var(--border)]"
                        }`}
                      >
                        <PackAvatar packId={av.id} size={56} />
                        {selected && (
                          <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[var(--accent)] text-white">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-6">
                <label htmlFor={`${titleId}-handle`} className="text-[13px] font-semibold text-[var(--ink)]">
                  Username
                </label>
                <div
                  className={`mt-2 flex h-12 items-center gap-1 rounded-2xl border bg-[var(--surface-2)] px-4 transition focus-within:border-[var(--accent)] ${
                    cleanHandle && !handleOk ? "border-[var(--no)]" : "border-[var(--border)]"
                  }`}
                >
                  <span className="text-[15px] font-semibold text-[var(--muted)]">@</span>
                  <input
                    ref={handleRef}
                    id={`${titleId}-handle`}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleOk && setStep(2)}
                    maxLength={24}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="your_name"
                    aria-describedby={`${titleId}-hint`}
                    className="h-full w-full bg-transparent text-[15px] font-semibold text-[var(--ink)] outline-none placeholder:font-medium placeholder:text-[var(--faint)]"
                  />
                </div>
                <p
                  id={`${titleId}-hint`}
                  className={`mt-2 text-[13px] ${cleanHandle && !handleOk ? "text-[#b42318] dark:text-[var(--no-ink)]" : "text-[var(--muted)]"}`}
                >
                  {handleHint}
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] font-semibold text-[var(--muted)]">Step 2 of 2</p>
              <h2 id={titleId} className="mt-1 text-[24px] font-bold leading-[1.2] tracking-[-0.02em] text-[var(--ink)]">
                What do you watch?
              </h2>
              <p className="mt-2 text-[15px] leading-[1.5] text-[var(--ink-2)]">
                We&apos;ll put these games first in your feed.
              </p>

              <fieldset className="mt-6">
                <legend className="text-[13px] font-semibold text-[var(--ink)]">Sports · pick any</legend>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {SPORTS.map(({ label, sport }) => {
                    const active = favoriteSports.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleSport(label)}
                        aria-pressed={active}
                        className={`flex min-h-14 items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-left text-[15px] font-semibold transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <SportIllustration
                          sport={sport}
                          size={20}
                          className={active ? "text-[var(--accent)]" : "text-[var(--muted)]"}
                        />
                        <span className="flex-1 leading-tight">
                          {label}
                          <SportPulse counts={games[sport]} />
                        </span>
                        {active && <Check className="h-4 w-4 text-[var(--accent)]" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="mt-6">
                <legend className="text-[13px] font-semibold text-[var(--ink)]">How much have you played markets?</legend>
                <div role="radiogroup" className="mt-3 space-y-2">
                  {LEVELS.map((lvl) => {
                    const active = experience === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setExperience(lvl.id)}
                        className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            active ? "border-[var(--accent)]" : "border-[var(--faint)]"
                          }`}
                        >
                          {active && <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />}
                        </span>
                        <span>
                          <span className="block text-[15px] font-semibold text-[var(--ink)]">{lvl.title}</span>
                          <span className="block text-[13px] text-[var(--muted)]">{lvl.hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-[var(--border)] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
          {step === 1 ? (
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-full px-4 text-[15px] font-semibold text-[var(--muted)] transition hover:text-[var(--ink)]"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex h-12 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-[var(--ink-2)] transition hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          <button
            type="button"
            disabled={step === 1 ? !handleOk : favoriteSports.length === 0}
            onClick={step === 1 ? () => setStep(2) : finish}
            className="ml-auto inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-6 text-[15px] font-semibold text-white transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {step === 1 ? "Continue" : "Start watching"}
            {step === 1 ? <ArrowRight className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

function SportPulse({ counts }: { counts?: { live: number; upcoming: number } }) {
  if (counts?.live) {
    return (
      <span className="mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-2)]">
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
        {counts.live} live now
      </span>
    );
  }
  if (counts?.upcoming) {
    return (
      <span className="mt-0.5 block text-[12px] font-medium text-[var(--muted)]">
        {counts.upcoming} coming up
      </span>
    );
  }
  return null;
}
