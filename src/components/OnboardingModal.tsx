"use client";

import React, { useState } from "react";
import { ArrowRight, Check, Sparkles, X } from "lucide-react";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";

export interface OnboardingProfile {
  handle: string;
  avatarId: string;
  favoriteSports: string[];
  experience: string;
  platforms: string[];
  completedAt: string;
}

const SPORTS_OPTS = ["Football", "NBA", "Formula 1", "ATP Tennis", "UFC / MMA"];
const EXP_OPTS = [
  { id: "first-timer", label: "New to sports markets" },
  { id: "weekend", label: "Weekend match-day bettor" },
  { id: "sharp", label: "Daily trader / sharp" },
];
const PLATFORM_OPTS = [
  "Polymarket",
  "Kalshi",
  "DraftKings / FanDuel",
  "Bet365 / Stake",
  "Fantasy League",
  "None yet",
];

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
  const [handle, setHandle] = useState("alex_sports");
  const [avatarId, setAvatarId] = useState("spartan-blue");
  const [favoriteSports, setFavoriteSports] = useState<string[]>(["Football", "NBA"]);
  const [experience, setExperience] = useState("weekend");
  const [platforms, setPlatforms] = useState<string[]>(["Polymarket"]);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleFinish = async () => {
    setSaving(true);
    const profile: OnboardingProfile = {
      handle: handle.replace(/^@/, "").trim() || "spartan",
      avatarId,
      favoriteSports: favoriteSports.length ? favoriteSports : ["Football"],
      experience,
      platforms,
      completedAt: new Date().toISOString(),
    };
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
    } catch {
      // non-blocking telemetry
    } finally {
      setSaving(false);
      onComplete(profile);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
      <div className="gloss-card squircle-lg animate-fill-pop relative w-full max-w-lg p-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
          aria-label="Skip onboarding"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)]">
          <Sparkles className="h-3.5 w-3.5" />
          Quick Setup · Step {step} of 2
        </div>

        {step === 1 ? (
          <div className="mt-3 space-y-5">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                Pick your Spartan avatar &amp; handle
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Zero seed phrases. Personalize your feed in 10 seconds.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {DEFAULT_AVATAR_PACKS.map((av) => {
                const selected = avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`squircle-sm flex flex-col items-center gap-1.5 p-2.5 transition ${
                      selected
                        ? "bg-[var(--accent-soft)] ring-2 ring-[var(--accent)]"
                        : "bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                    }`}
                  >
                    <PackAvatar packId={av.id} size={42} />
                    <span className="truncate text-[10px] font-bold text-[var(--ink-2)]">
                      {av.label.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Your Handle
              </label>
              <div className="mt-1.5 flex items-center gap-2 rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
                <span className="text-sm font-bold text-[var(--muted)]">@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  maxLength={24}
                  className="w-full bg-transparent text-sm font-bold text-[var(--ink)] outline-none"
                  placeholder="your_handle"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Skip for now
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold"
              >
                Next: Your Sports
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                Tailor your live feed &amp; odds
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Helps us prioritize your sports and calibrate statistical signals.
              </p>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Sports You Watch
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SPORTS_OPTS.map((s) => {
                  const active = favoriteSports.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleItem(favoriteSports, setFavoriteSports, s)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Betting / Trading History
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                {EXP_OPTS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setExperience(opt.id)}
                    className={`squircle-sm px-3 py-2 text-left text-xs font-bold transition ${
                      experience === opt.id
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent)]"
                        : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Platforms You Currently Use
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PLATFORM_OPTS.map((pl) => {
                  const active = platforms.includes(pl);
                  return (
                    <button
                      key={pl}
                      type="button"
                      onClick={() => toggleItem(platforms, setPlatforms, pl)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[var(--ink)] text-[var(--bg)]"
                          : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                      }`}
                    >
                      {pl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-bold text-[var(--muted)] hover:text-[var(--ink)]"
              >
                ← Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Enter Live Feed"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
