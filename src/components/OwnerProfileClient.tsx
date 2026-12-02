"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Check, Copy, Volume2, VolumeX } from "lucide-react";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import { PnlCardStudio } from "./PnlCardStudio";
import { PwaInstallPill } from "./PwaInstallPill";
import { isSoundMuted, playClickSound, playFillSound, setSoundMuted } from "@/lib/sound";

const CLUB_PRESETS = ["Arsenal", "Real Madrid", "Bayern Munich", "Chelsea", "Boston Celtics", "Scuderia Ferrari"];
const PLAYER_PRESETS = ["Bukayo Saka", "Jayson Tatum", "Lewis Hamilton", "Carlos Alcaraz", "Cole Palmer", "Ilia Topuria"];

export function OwnerProfileClient() {
  const [handle, setHandle] = useState("alex_sports");
  const [displayName, setDisplayName] = useState("Alex Rivera");
  const [bio, setBio] = useState("Match-day football & NBA trader. Backing high-xG spots live.");
  const [avatarUrl, setAvatarUrl] = useState("/avatars/av-1.jpg");
  const [favoriteClubs, setFavoriteClubs] = useState<string[]>(["Arsenal", "Boston Celtics"]);
  const [favoritePlayers, setFavoritePlayers] = useState<string[]>(["Bukayo Saka", "Jayson Tatum"]);
  const [muted, setMuted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMuted(isSoundMuted());
    let localHandle = "alex_sports";
    try {
      const saved = localStorage.getItem("sparta_onboarding_v1");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.handle) {
          setHandle(p.handle);
          localHandle = p.handle;
        }
        if (p.avatarId) {
          const found = DEFAULT_AVATAR_PACKS.find((a) => a.id === p.avatarId);
          if (found) setAvatarUrl(found.src);
        }
      }
      const savedFull = localStorage.getItem("sparta_owner_profile_v1");
      if (savedFull) {
        const f = JSON.parse(savedFull);
        if (f.displayName) setDisplayName(f.displayName);
        if (f.bio) setBio(f.bio);
        if (f.avatarUrl) setAvatarUrl(f.avatarUrl);
        if (Array.isArray(f.favoriteClubs)) setFavoriteClubs(f.favoriteClubs);
        if (Array.isArray(f.favoritePlayers)) setFavoritePlayers(f.favoritePlayers);
      }
    } catch {
      // ignore
    }

    // Hydrate from D1 if already persisted
    fetch(`/api/profile?handle=${encodeURIComponent(localHandle)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          setDisplayName(data.profile.displayName || displayName);
          if (data.profile.bio) setBio(data.profile.bio);
          if (data.profile.avatarUrl) setAvatarUrl(data.profile.avatarUrl);
          if (data.profile.favoriteClubs?.length) setFavoriteClubs(data.profile.favoriteClubs);
          if (data.profile.favoritePlayers?.length) setFavoritePlayers(data.profile.favoritePlayers);
        }
      })
      .catch(() => {});
  }, []);

  const referralCode = `SPARTA-${handle.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8) || "PRO"}`;

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    playClickSound();
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item].slice(0, 5));
  };

  // Compress uploaded image to crisp 256x256 JPEG data URI
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
        setAvatarUrl(c.toDataURL("image/jpeg", 0.82));
        playFillSound();
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async () => {
    setSaving(true);
    playClickSound();
    const payload = {
      handle,
      displayName,
      bio,
      avatarUrl,
      favoriteClubs,
      favoritePlayers,
      favoriteSports: ["Football", "NBA"],
      referralCode,
    };
    try {
      localStorage.setItem("sparta_owner_profile_v1", JSON.stringify(payload));
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      playFillSound();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClickSound();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-24 lg:pb-12">
      {/* Top Bar */}
      <div className="gloss-card squircle-md sticky top-14 z-30 flex items-center justify-between px-3.5 py-2.5 lg:top-5">
        <div className="flex items-center gap-2.5">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-sm font-extrabold text-[var(--ink)]">My Profile</span>
        </div>
        <div className="flex items-center gap-2">
          <PwaInstallPill compact />
          <button
            type="button"
            onClick={toggleSound}
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink-2)]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--yes)]" />}
            <span className="hidden sm:inline">{muted ? "Muted" : "SFX On"}</span>
          </button>
        </div>
      </div>

      {/* BENTO CARD PLACEMENT GRID */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Identity, PFP Upload & Bio */}
        <section className="gloss-card squircle-lg space-y-4 p-5 lg:col-span-7">
          <div className="flex items-center gap-4">
            <div className="relative">
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-16 w-16 rounded-full object-cover ring-2 ring-[var(--accent)]/40"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-md"
                title="Upload custom profile picture"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="min-w-0 flex-1">
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={36}
                className="w-full bg-transparent text-lg font-extrabold text-[var(--ink)] outline-none"
                placeholder="Display Name"
              />
              <div className="flex items-center gap-1 text-xs font-bold text-[var(--muted)]">
                <span>@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  maxLength={24}
                  className="w-40 bg-transparent text-[var(--ink-2)] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Preset HD Rendered Avatars */}
          <div className="flex items-center gap-2">
            {DEFAULT_AVATAR_PACKS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setAvatarUrl(av.src);
                }}
                className={`rounded-full p-0.5 transition ${
                  avatarUrl === av.src ? "ring-2 ring-[var(--accent)]" : "opacity-75 hover:opacity-100"
                }`}
              >
                <PackAvatar packId={av.id} size={36} />
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={200}
            placeholder="Write your sports bio..."
            className="w-full resize-none rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-[var(--ink)] outline-none"
          />

          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/u/${encodeURIComponent(handle)}`}
              className="text-xs font-bold text-[var(--accent)] hover:underline"
            >
              View Public Page →
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={saveProfile}
              className="gloss-cta rounded-full px-5 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {saving ? "Saving..." : savedNotice ? "Saved to D1 ✓" : "Save Profile"}
            </button>
          </div>
        </section>

        {/* Card 2: My Clubs & Best Players + Referral Code */}
        <section className="gloss-card squircle-lg flex flex-col justify-between space-y-4 p-5 lg:col-span-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              My Clubs
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CLUB_PRESETS.map((c) => {
                const active = favoriteClubs.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleItem(favoriteClubs, setFavoriteClubs, c)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      active ? "bg-[var(--accent)] text-white" : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Best / Favorite Players
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PLAYER_PRESETS.map((pl) => {
                const active = favoritePlayers.includes(pl);
                return (
                  <button
                    key={pl}
                    type="button"
                    onClick={() => toggleItem(favoritePlayers, setFavoritePlayers, pl)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      active ? "bg-[var(--ink)] text-[var(--bg)]" : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                    }`}
                  >
                    {pl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Referral Code</div>
              <div className="text-xs font-extrabold text-[var(--accent)]">{referralCode}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                playClickSound();
                navigator.clipboard?.writeText(referralCode).catch(() => {});
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="rounded-full bg-[var(--surface)] px-3 py-1 text-[11px] font-bold text-[var(--ink)]"
            >
              {copiedCode ? <Check className="inline h-3 w-3 text-[var(--yes)]" /> : <Copy className="inline h-3 w-3" />}{" "}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        </section>
      </div>

      {/* Card 3: 3-Style Shareable PnL Card Studio */}
      <section className="gloss-card squircle-lg p-5">
        <h2 className="mb-3.5 text-sm font-extrabold text-[var(--ink)]">Shareable PnL Cards</h2>
        <PnlCardStudio handle={handle} referralCode={referralCode} />
      </section>
    </div>
  );
}
