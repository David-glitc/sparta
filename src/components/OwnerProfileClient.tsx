"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Clock,
  Coins,
  Copy,
  Gift,
  Pencil,
  Share2,
  TrendingUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import { EquityCurveChart } from "./EquityCurveChart";
import { PnlCardStudio } from "./PnlCardStudio";
import { PwaInstallPill } from "./PwaInstallPill";
import { isSoundMuted, playClickSound, playFillSound, playTipSound, setSoundMuted } from "@/lib/sound";

const CLUB_PRESETS = ["Arsenal", "Real Madrid", "Bayern Munich", "Chelsea", "Boston Celtics", "Scuderia Ferrari"];
const PLAYER_PRESETS = ["Bukayo Saka", "Jayson Tatum", "Lewis Hamilton", "Carlos Alcaraz", "Cole Palmer", "Ilia Topuria"];

const SEEDED_POSITIONS = [
  {
    id: "pos-ars-bay",
    marketId: "mkt-world-ars-bay-ft",
    question: "Arsenal to beat Bayern Munich (FT)",
    sport: "Football",
    side: "YES" as const,
    shares: 182.4,
    avgEntry: 0.56,
    current: 0.64,
    valueUsd: 116.74,
    pnlUsd: 14.59,
    status: "open" as const,
  },
  {
    id: "pos-bos-lal",
    marketId: "mkt-poly-bos-lal",
    question: "Celtics -4.5 vs Lakers (Full Game)",
    sport: "NBA",
    side: "YES" as const,
    shares: 140.0,
    avgEntry: 0.52,
    current: 0.61,
    valueUsd: 85.4,
    pnlUsd: 12.6,
    status: "open" as const,
  },
  {
    id: "pos-f1-lec",
    marketId: "mkt-f1-monaco-pole",
    question: "Leclerc Top 3 Finish · Grand Prix",
    sport: "F1",
    side: "NO" as const,
    shares: 95.0,
    avgEntry: 0.44,
    current: 0.39,
    valueUsd: 37.05,
    pnlUsd: -4.75,
    status: "open" as const,
  },
  {
    id: "pos-rma-bar",
    marketId: "mkt-world-rma-bar",
    question: "Real Madrid Over 1.5 Team Goals",
    sport: "Football",
    side: "YES" as const,
    shares: 210.0,
    avgEntry: 0.62,
    current: 1.0,
    valueUsd: 210.0,
    pnlUsd: 79.8,
    status: "closed" as const,
  },
];

const SEEDED_POST_EARNINGS = [
  {
    id: "pe-1",
    title: "Arsenal high press is suffocating Bayern's pivot — Saka 1v1 all night.",
    sport: "Football",
    tippedUsd: 148.0,
    creatorFeeUsd: 34.2,
    tipsCount: 19,
    time: "2h ago",
  },
  {
    id: "pe-2",
    title: "Celtics closing 5-out lineup has a +14.2 net rating in Q4. Backing YES under 62¢.",
    sport: "NBA",
    tippedUsd: 112.0,
    creatorFeeUsd: 21.8,
    tipsCount: 14,
    time: "6h ago",
  },
  {
    id: "pe-3",
    title: "Ferrari tire deg on mediums is real — fading the early podium hype.",
    sport: "F1",
    tippedUsd: 82.0,
    creatorFeeUsd: 12.4,
    tipsCount: 9,
    time: "1d ago",
  },
];

const SEEDED_TRANSACTIONS = [
  { id: "tx-1", type: "Trade", label: "Bought YES · Arsenal vs Bayern", amountUsd: -102.15, rebateUsd: 0.15, time: "14m ago" },
  { id: "tx-2", type: "Tip In", label: "Tipped by @xg_oracle on Arsenal take", amountUsd: 25.0, feeUsd: -0.25, time: "41m ago" },
  { id: "tx-3", type: "Rebate", label: "Daily USDC Trading & Tipping Rebate", amountUsd: 8.45, rebateUsd: 8.45, time: "3h ago" },
  { id: "tx-4", type: "Creator", label: "0.1% Market Creator Volume Accrual", amountUsd: 34.2, time: "5h ago" },
  { id: "tx-5", type: "Trade", label: "Settled YES · Real Madrid O1.5 Goals", amountUsd: 210.0, rebateUsd: 0.31, time: "1d ago" },
];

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
  const [editOpen, setEditOpen] = useState(false);

  // Interactive Portfolio & Rebate State
  const [cashUsd, setCashUsd] = useState(1009.41);
  const [claimableRebateUsd, setClaimableRebateUsd] = useState(14.85);
  const [claimedToast, setClaimedToast] = useState<string | null>(null);
  const [posStatus, setPosStatus] = useState<"open" | "closed">("open");
  const [posSport, setPosSport] = useState<"All" | "Football" | "NBA" | "F1">("All");
  const [rightTab, setRightTab] = useState<"feed" | "transactions" | "earnings" | "rebates">("feed");
  const [minSizeOnly, setMinSizeOnly] = useState(false);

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
  const openPositionsValue = SEEDED_POSITIONS.filter((p) => p.status === "open").reduce(
    (sum, p) => sum + p.valueUsd,
    0
  );
  const totalPortfolioUsd = Number((cashUsd + openPositionsValue).toFixed(2));

  // Cumulative daily tips economics (1% protocol fee + rebates)
  const cumulativeDailyTipsUsd = SEEDED_POST_EARNINGS.reduce((s, p) => s + p.tippedUsd, 0);
  const dailyTipFeeUsd = Number((cumulativeDailyTipsUsd * 0.01).toFixed(2));
  const netTipsUsd = Number((cumulativeDailyTipsUsd - dailyTipFeeUsd).toFixed(2));
  const creatorVolumeFeeUsd = SEEDED_POST_EARNINGS.reduce((s, p) => s + p.creatorFeeUsd, 0);

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    playClickSound();
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item].slice(0, 5));
  };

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
      setTimeout(() => {
        setSavedNotice(false);
        setEditOpen(false);
      }, 1200);
    } finally {
      setSaving(false);
    }
  };

  const handleClaimRebates = () => {
    if (claimableRebateUsd <= 0) return;
    playTipSound();
    const amt = claimableRebateUsd;
    setCashUsd((prev) => Number((prev + amt).toFixed(2)));
    setClaimableRebateUsd(0);
    setClaimedToast(`+$${amt.toFixed(2)} USDC rebate claimed to cash balance`);
    setTimeout(() => setClaimedToast(null), 3200);
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playClickSound();
  };

  const filteredPositions = SEEDED_POSITIONS.filter(
    (p) => p.status === posStatus && (posSport === "All" || p.sport === posSport)
  );

  const filteredTransactions = SEEDED_TRANSACTIONS.filter(
    (t) => !minSizeOnly || Math.abs(t.amountUsd) >= 25
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-4 pb-24 lg:pb-12">
      {/* Compact Solid Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/app"
            prefetch
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#F3F5FA] dark:border-[#1E2332] dark:bg-[#11141E] dark:text-white dark:hover:bg-[#191E2D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
            Portfolio &amp; Profile
          </span>
        </div>
        <div className="flex items-center gap-2">
          <PwaInstallPill compact />
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-bold text-[#3D485C] transition hover:bg-[#F3F5FA] dark:border-[#1E2332] dark:bg-[#11141E] dark:text-[#CBD5E1] dark:hover:bg-[#191E2D]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[#10D87E]" />}
            <span className="hidden sm:inline">{muted ? "Muted" : "SFX On"}</span>
          </button>
        </div>
      </div>

      {/* SOLID PROFILE BANNER & IDENTITY HEADER (fomo.family-inspired) */}
      <section className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
        {/* Solid Architectural Banner */}
        <div className="relative h-28 w-full bg-[#151A28] sm:h-32 dark:bg-[#141824]">
          <div
            className="absolute inset-0 opacity-90"
            style={{
              backgroundImage:
                "linear-gradient(120deg, #131826 0%, #1B2338 55%, #161C2C 100%)",
            }}
          />
          <div className="absolute right-3 bottom-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setEditOpen((v) => !v);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0C101A]/90 text-white transition hover:bg-[#1E263B]"
              title="Edit profile"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Overlapping Avatar + Identity + Right Action Bar */}
        <div className="px-5 pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="relative -mt-10 shrink-0">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-20 w-20 rounded-full border-4 border-white bg-[#11141E] object-cover dark:border-[#11141E]"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#4F7DF3] text-white shadow-md transition hover:bg-[#3B6AE6]"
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

              <div className="min-w-0 pb-0.5">
                <h1 className="truncate text-xl font-extrabold tracking-tight text-[#0C1220] dark:text-white">
                  {displayName}
                </h1>
                <div className="text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
                  @{handle}
                </div>
              </div>
            </div>

            {/* Right Stats + Solid Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-4 pr-2 text-center tabular-nums">
                <div>
                  <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">24</div>
                  <div className="text-[11px] font-semibold text-[#6C778C] dark:text-[#7E879E]">Following</div>
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">182</div>
                  <div className="text-[11px] font-semibold text-[#6C778C] dark:text-[#7E879E]">Followers</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`https://sparta.kierkegaard.space/u/${encodeURIComponent(handle)}`);
                  playClickSound();
                  setClaimedToast("Public profile link copied");
                  setTimeout(() => setClaimedToast(null), 2000);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white dark:hover:bg-[#22293F]"
                title="Share public profile"
              >
                <Share2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setEditOpen((v) => !v);
                }}
                className="h-9 rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-4 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white dark:hover:bg-[#22293F]"
              >
                {editOpen ? "Close editor" : "Edit profile"}
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setRightTab("rebates");
                }}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-[#4F7DF3] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                title="View rebates & rewards"
              >
                <Gift className="h-3.5 w-3.5" />
                <span>Rebates</span>
              </button>
            </div>
          </div>

          {/* Inline Metadata Strip + Bio */}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" /> Avg hold 1h 42m
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#10D87E]" /> 18 trades · 72% win rate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Joined Sep 2026
            </span>
            <Link
              href={`/u/${encodeURIComponent(handle)}`}
              className="inline-flex items-center gap-1 font-bold text-[#4F7DF3] hover:underline"
            >
              Public page <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {bio && (
            <p className="mt-2.5 max-w-2xl text-xs font-medium leading-relaxed text-[#3D485C] dark:text-[#A9B3C9]">
              {bio}
            </p>
          )}

          {/* Solid Club & Player Tag Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {favoriteClubs.map((club) => (
              <span
                key={club}
                className="rounded-lg bg-[#EDF1F8] px-2.5 py-1 text-[11px] font-bold text-[#0C1220] dark:bg-[#191F30] dark:text-[#E2E8F0]"
              >
                {club}
              </span>
            ))}
            {favoritePlayers.map((player) => (
              <span
                key={player}
                className="rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-bold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]"
              >
                {player}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* INLINE SOLID PROFILE EDITOR (toggled by Edit profile) */}
      {editOpen && (
        <section className="rounded-2xl border border-[#4F7DF3]/40 bg-white p-5 shadow-sm dark:border-[#4F7DF3]/35 dark:bg-[#11141E]">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                Identity &amp; Avatar
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={36}
                  placeholder="Display name"
                  className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3.5 py-2 text-xs font-bold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
                />
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  maxLength={24}
                  placeholder="handle"
                  className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3.5 py-2 text-xs font-bold text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
                />
              </div>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={200}
                placeholder="Write your sports bio..."
                className="w-full resize-none rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3.5 py-2 text-xs font-medium text-[#0C1220] outline-none focus:border-[#4F7DF3] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-white"
              />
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
                      avatarUrl === av.src ? "ring-2 ring-[#4F7DF3]" : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    <PackAvatar packId={av.id} size={36} />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                  My Clubs
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {CLUB_PRESETS.map((club) => {
                    const active = favoriteClubs.includes(club);
                    return (
                      <button
                        key={club}
                        type="button"
                        onClick={() => toggleItem(favoriteClubs, setFavoriteClubs, club)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "bg-[#4F7DF3] text-white"
                            : "bg-[#EDF1F8] text-[#3D485C] dark:bg-[#191F30] dark:text-[#A9B3C9]"
                        }`}
                      >
                        {club}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                  Best Players
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {PLAYER_PRESETS.map((player) => {
                    const active = favoritePlayers.includes(player);
                    return (
                      <button
                        key={player}
                        type="button"
                        onClick={() => toggleItem(favoritePlayers, setFavoritePlayers, player)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? "bg-[#10D87E] text-[#06150E]"
                            : "bg-[#EDF1F8] text-[#3D485C] dark:bg-[#191F30] dark:text-[#A9B3C9]"
                        }`}
                      >
                        {player}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveProfile}
                  className="rounded-xl bg-[#4F7DF3] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6] disabled:opacity-50"
                >
                  {saving ? "Saving..." : savedNotice ? "Saved to D1 ✓" : "Save Profile"}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {claimedToast && (
        <div className="rounded-xl border border-[#10D87E]/40 bg-[#0E2A22] px-4 py-2.5 text-xs font-extrabold text-[#10D87E]">
          {claimedToast}
        </div>
      )}

      {/* ASYMMETRIC 2-COLUMN FOMO.FAMILY-STYLE COMMAND GRID */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN (5 cols): Equity Chart + Total Cash & Rebates + Your Positions */}
        <div className="space-y-4 lg:col-span-5">
          {/* 1. Interactive USD Equity & PnL Curve */}
          <EquityCurveChart
            currentValueUsd={totalPortfolioUsd}
            subtitle="24h portfolio PnL"
          />

          {/* 2. Solid Total Cash + Rebates Vault Card */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#F3F5FA] text-base font-extrabold text-[#0C1220] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white">
                  $
                </div>
                <div className="tabular-nums">
                  <div className="text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                    Total cash
                  </div>
                  <div className="text-lg font-extrabold text-[#0C1220] dark:text-white">
                    ${cashUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setClaimedToast("Withdraw flow opens connected Solana wallet");
                    setTimeout(() => setClaimedToast(null), 2400);
                  }}
                  className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3.5 py-2 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#1A2032] dark:text-white dark:hover:bg-[#232B42]"
                >
                  Withdraw
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playFillSound();
                    setCashUsd((v) => Number((v + 100).toFixed(2)));
                    setClaimedToast("+$100.00 USDC instant practice deposit added");
                    setTimeout(() => setClaimedToast(null), 2400);
                  }}
                  className="rounded-xl bg-[#4F7DF3] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                >
                  Deposit
                </button>
              </div>
            </div>

            {/* Rebates + 1% Cumulative Daily Tip Fee Strip */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3F5FA] px-3 py-2.5 dark:bg-[#0B0D14]">
              <div className="tabular-nums">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                  <Gift className="h-3.5 w-3.5 text-[#10D87E]" />
                  <span>Daily Rebates (15% tier)</span>
                </div>
                <div className="mt-0.5 text-sm font-extrabold text-[#00B86B] dark:text-[#10D87E]">
                  +${claimableRebateUsd.toFixed(2)} USDC claimable
                </div>
              </div>
              <button
                type="button"
                disabled={claimableRebateUsd <= 0}
                onClick={handleClaimRebates}
                className="rounded-lg bg-[#10D87E] px-3 py-1.5 text-[11px] font-extrabold text-[#06150E] transition hover:brightness-110 disabled:opacity-40"
              >
                {claimableRebateUsd > 0 ? "Claim Rebate" : "Claimed ✓"}
              </button>
            </div>
            <div className="mt-2 text-[11px] font-medium text-[#6C778C] dark:text-[#7E879E]">
              1% protocol fee on cumulative daily tips · Daily fee rebates paid back in USDC.
            </div>
          </div>

          {/* 3. Solid Your Positions Card */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[#0C1220] dark:text-white">
                Your positions
              </h2>
              <div className="inline-flex rounded-lg border border-[#E4E7EC] bg-[#F3F5FA] p-0.5 dark:border-[#232A3E] dark:bg-[#0B0D14]">
                {(["open", "closed"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setPosStatus(st);
                    }}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-extrabold capitalize transition ${
                      posStatus === st
                        ? "bg-[#0C1220] text-white dark:bg-[#232A3E] dark:text-white"
                        : "text-[#6C778C] dark:text-[#7E879E]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Sport Filter Pills */}
            <div className="mt-3 flex items-center gap-1.5">
              {(["All", "Football", "NBA", "F1"] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setPosSport(sp);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                    posSport === sp
                      ? "bg-[#0C1220] text-white dark:bg-[#1E2538] dark:text-white"
                      : "text-[#6C778C] hover:text-[#0C1220] dark:text-[#7E879E] dark:hover:text-white"
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            {/* Table Header */}
            <div className="mt-3 flex items-center justify-between border-b border-[#E4E7EC] pb-2 text-[11px] font-bold text-[#6C778C] dark:border-[#1E2332] dark:text-[#7E879E]">
              <span>Market</span>
              <span>Value / PnL</span>
            </div>

            {/* Rows */}
            <div className="divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
              {filteredPositions.length > 0 ? (
                filteredPositions.map((p) => (
                  <Link
                    key={p.id}
                    href={`/app/market/${encodeURIComponent(p.marketId)}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#0C1220] dark:text-white">
                        {p.question}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold tabular-nums">
                        <span
                          className={
                            p.side === "YES"
                              ? "text-[#00B86B] dark:text-[#10D87E]"
                              : "text-[#F04438] dark:text-[#FF5A52]"
                          }
                        >
                          {p.side} · {p.shares.toFixed(0)} sh
                        </span>
                        <span className="text-[#6C778C] dark:text-[#7E879E]">
                          {(p.avgEntry * 100).toFixed(0)}¢ → {(p.current * 100).toFixed(0)}¢
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="text-xs font-extrabold text-[#0C1220] dark:text-white">
                        ${p.valueUsd.toFixed(2)}
                      </div>
                      <div
                        className={`text-[11px] font-extrabold ${
                          p.pnlUsd >= 0
                            ? "text-[#00B86B] dark:text-[#10D87E]"
                            : "text-[#F04438] dark:text-[#FF5A52]"
                        }`}
                      >
                        {p.pnlUsd >= 0 ? "+" : "-"}${Math.abs(p.pnlUsd).toFixed(2)}
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="py-8 text-center text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
                  No {posStatus} positions in {posSport}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Solid Tabbed Feed / Transactions / Tips & Earnings / Rebates + Referral + PnL Studio */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tabbed Command Activity Panel */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3 dark:border-[#1E2332]">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "feed", label: "Feed" },
                    { id: "transactions", label: "Transactions" },
                    { id: "earnings", label: "Tips & Earnings" },
                    { id: "rebates", label: "Rebates" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setRightTab(t.id);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                      rightTab === t.id
                        ? "bg-[#0C1220] text-white dark:bg-[#232A3E] dark:text-white"
                        : "text-[#6C778C] hover:text-[#0C1220] dark:text-[#7E879E] dark:hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {rightTab === "transactions" && (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setMinSizeOnly((v) => !v);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    minSizeOnly
                      ? "border-[#4F7DF3] bg-[#4F7DF3] text-white"
                      : "border-[#E4E7EC] bg-[#F3F5FA] text-[#6C778C] dark:border-[#232A3E] dark:bg-[#0B0D14] dark:text-[#7E879E]"
                  }`}
                >
                  Min $25
                </button>
              )}
            </div>

            {/* Tab 1: Feed (with USD Tipped & Creator Earnings per post) */}
            {rightTab === "feed" && (
              <div className="mt-3 space-y-2.5">
                {SEEDED_POST_EARNINGS.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 dark:border-[#1E2332] dark:bg-[#0B0D14]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                      <span className="rounded-md bg-[#EDF1F8] px-2 py-0.5 text-[#0C1220] dark:bg-[#191F30] dark:text-[#CBD5E1]">
                        {post.sport}
                      </span>
                      <span>{post.time}</span>
                    </div>
                    <p className="mt-2 text-xs font-semibold leading-relaxed text-[#0C1220] dark:text-[#E2E8F0]">
                      {post.title}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4DE] px-2.5 py-1 text-[11px] font-extrabold text-[#B76E00] dark:bg-[#2A200D] dark:text-[#F5B23B]">
                        <Coins className="h-3 w-3" /> ${post.tippedUsd.toFixed(2)} tipped ({post.tipsCount})
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-extrabold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]">
                        +${post.creatorFeeUsd.toFixed(2)} market earnings
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tab 2: Transactions */}
            {rightTab === "transactions" && (
              <div className="mt-2 divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
                {filteredTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#EDF1F8] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#3D485C] dark:bg-[#1A2032] dark:text-[#CBD5E1]">
                          {tx.type}
                        </span>
                        <span className="truncate text-xs font-bold text-[#0C1220] dark:text-white">
                          {tx.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-semibold text-[#6C778C] dark:text-[#7E879E]">
                        {tx.time}
                        {tx.feeUsd ? ` · 1% daily tip fee ($${Math.abs(tx.feeUsd).toFixed(2)})` : ""}
                        {tx.rebateUsd && tx.type === "Trade" ? ` · +$${tx.rebateUsd.toFixed(2)} rebate` : ""}
                      </div>
                    </div>
                    <div
                      className={`shrink-0 text-xs font-extrabold tabular-nums ${
                        tx.amountUsd >= 0
                          ? "text-[#00B86B] dark:text-[#10D87E]"
                          : "text-[#0C1220] dark:text-white"
                      }`}
                    >
                      {tx.amountUsd >= 0 ? "+" : "-"}${Math.abs(tx.amountUsd).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tab 3: Tips & Earnings (1% Cumulative Daily Tip Fee transparent ledger) */}
            {rightTab === "earnings" && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 tabular-nums">
                  <div className="rounded-xl bg-[#F3F5FA] p-3 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      Daily Tips Gross
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#0C1220] dark:text-white">
                      ${cumulativeDailyTipsUsd.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F3F5FA] p-3 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      1% Protocol Fee
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#F04438] dark:text-[#FF5A52]">
                      -${dailyTipFeeUsd.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F3F5FA] p-3 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      Net Tips (99%)
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#00B86B] dark:text-[#10D87E]">
                      ${netTipsUsd.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F3F5FA] p-3 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      0.1% Creator Vol
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#4F7DF3]">
                      +${creatorVolumeFeeUsd.toFixed(2)}
                    </div>
                  </div>
                </div>
                <p className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#3D485C] dark:border-[#1E2332] dark:bg-[#0B0D14] dark:text-[#A9B3C9]">
                  SPARTA takes a flat <strong className="text-[#0C1220] dark:text-white">1% fee on cumulative daily tips</strong> (99% settles directly to the author in USDC) and routes a share back to active traders and tippers via daily USDC rebates.
                </p>
              </div>
            )}

            {/* Tab 4: Rebates */}
            {rightTab === "rebates" && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 tabular-nums">
                  <div className="rounded-xl bg-[#F3F5FA] p-3.5 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      Active Tier
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#4F7DF3]">
                      Silver · 15% Back
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F3F5FA] p-3.5 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      Claimable Now
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#00B86B] dark:text-[#10D87E]">
                      +${claimableRebateUsd.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F3F5FA] p-3.5 dark:bg-[#0B0D14]">
                    <div className="text-[10px] font-bold uppercase text-[#6C778C] dark:text-[#7E879E]">
                      Lifetime Rebates
                    </div>
                    <div className="mt-1 text-base font-extrabold text-[#0C1220] dark:text-white">
                      $49.20
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-3 dark:border-[#1E2332] dark:bg-[#0B0D14]">
                  <span className="text-xs font-semibold text-[#3D485C] dark:text-[#CBD5E1]">
                    Earn 10%–25% fee rebates automatically on daily trading &amp; tipping volume.
                  </span>
                  <button
                    type="button"
                    disabled={claimableRebateUsd <= 0}
                    onClick={handleClaimRebates}
                    className="shrink-0 rounded-lg bg-[#10D87E] px-3.5 py-1.5 text-xs font-extrabold text-[#06150E] transition hover:brightness-110 disabled:opacity-40"
                  >
                    {claimableRebateUsd > 0 ? `Claim $${claimableRebateUsd.toFixed(2)}` : "Claimed ✓"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Solid Referral Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-3.5 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                Referral Code · +5% Extra Fee Rebate
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#0C1220] dark:text-white">
                {referralCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(`https://sparta.kierkegaard.space/app?ref=${referralCode}`);
                playClickSound();
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F7DF3] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? "Copied" : "Copy Invite"}
            </button>
          </div>

          {/* 3-Style Shareable PnL Card Studio */}
          <PnlCardStudio
            handle={handle}
            referralCode={referralCode}
            pnlUsd={Number((totalPortfolioUsd - 980).toFixed(2))}
            roiPct={27.4}
            marketQuestion="Arsenal vs Bayern · Match-Day Portfolio"
          />
        </div>
      </div>
    </div>
  );
}
