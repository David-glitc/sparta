"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Volume2, VolumeX } from "lucide-react";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import { PnlCardStudio } from "./PnlCardStudio";
import { isSoundMuted, playClickSound, setSoundMuted } from "@/lib/sound";

export function OwnerProfileClient() {
  const [handle, setHandle] = useState("alex_sports");
  const [avatarId, setAvatarId] = useState("av-1");
  const [muted, setMuted] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
    try {
      const saved = localStorage.getItem("sparta_onboarding_v1");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.handle) setHandle(p.handle);
        if (p.avatarId) setAvatarId(p.avatarId);
      }
    } catch {
      // ignore
    }
  }, []);

  const referralCode = `SPARTA-${handle.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8) || "PRO"}`;

  const saveProfile = () => {
    playClickSound();
    try {
      const prev = JSON.parse(localStorage.getItem("sparta_onboarding_v1") || "{}");
      localStorage.setItem(
        "sparta_onboarding_v1",
        JSON.stringify({ ...prev, handle, avatarId })
      );
    } catch {
      // ignore
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClickSound();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 lg:pb-12">
      <div className="gloss-card squircle-md sticky top-16 z-30 flex items-center justify-between px-3.5 py-2.5 lg:top-5">
        <div className="flex items-center gap-3">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-sm font-extrabold text-[var(--ink)]">My Profile</span>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink-2)]"
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--yes)]" />}
          {muted ? "Sound Off" : "Sound On"}
        </button>
      </div>

      {/* Owner Identity & High-Fidelity Avatar Picker */}
      <section className="gloss-card squircle-lg space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <PackAvatar packId={avatarId} size={56} />
            <div>
              <div className="text-lg font-extrabold text-[var(--ink)]">@{handle}</div>
              <div className="text-xs font-semibold text-[var(--muted)]">
                Owner Account · Winnings Private by Default
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              navigator.clipboard?.writeText(referralCode).catch(() => {});
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 2000);
            }}
            className="gloss-surface inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold text-[var(--accent)]"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5 text-[var(--yes)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCode ? "Copied" : referralCode}
          </button>
        </div>

        {/* High-Fidelity Avatar Swatches (Zero Weird Names) */}
        <div className="flex flex-wrap items-center gap-3">
          {DEFAULT_AVATAR_PACKS.map((av) => (
            <button
              key={av.id}
              type="button"
              onClick={() => {
                playClickSound();
                setAvatarId(av.id);
              }}
              className={`rounded-full p-1 transition ${
                avatarId === av.id ? "ring-2 ring-[var(--accent)]" : "opacity-75 hover:opacity-100"
              }`}
            >
              <PackAvatar packId={av.id} size={46} />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-1 items-center gap-1.5 rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
            <span className="text-xs font-bold text-[var(--muted)]">@</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={24}
              className="w-full bg-transparent text-sm font-bold text-[var(--ink)] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={saveProfile}
            className="gloss-cta rounded-full px-5 py-2.5 text-xs font-extrabold"
          >
            {savedNotice ? "Saved ✓" : "Save Profile"}
          </button>
        </div>

        {/* Referral Metrics Strip */}
        <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
          <div className="gloss-surface squircle-sm p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Invited</div>
            <div className="mt-0.5 text-base font-extrabold text-[var(--ink)]">14</div>
          </div>
          <div className="gloss-surface squircle-sm p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Ref Volume</div>
            <div className="mt-0.5 text-base font-extrabold text-[var(--ink)]">$18.4k</div>
          </div>
          <div className="gloss-surface squircle-sm p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Earned</div>
            <div className="mt-0.5 text-base font-extrabold text-[var(--yes)]">$42.60</div>
          </div>
        </div>
      </section>

      {/* Stunning 3-Style Shareable PnL Card Studio */}
      <section className="gloss-card squircle-lg p-5 sm:p-6">
        <h2 className="mb-4 text-sm font-extrabold text-[var(--ink)]">Shareable PnL Cards</h2>
        <PnlCardStudio handle={handle} referralCode={referralCode} />
      </section>
    </div>
  );
}
