"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, ArrowRight, Camera, Check, Copy, Search, Shield, X } from "@/components/icons";
import type { SportKey } from "@/lib/types";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import { SportIllustration } from "./ClubBadge";
import { playClickSound, playFillSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import { asRecord, ownArrayField } from "@/lib/json-guards";

export interface OnboardingProfile {
  handle: string;
  displayName: string;
  avatarId: string;
  avatarUrl: string;
  favoriteSports: string[];
  favoriteClubs: string[];
  favoritePlayers: string[];
  experience: string;
  platforms: string[];
  completedAt: string;
}

interface SearchTeam {
  id: string;
  name: string;
  shortName?: string;
  abbreviation?: string;
  sportId?: string;
}

interface SearchAthlete {
  id: string;
  fullName: string;
  sportId?: string;
  teamName?: string;
}

const SPORTS: { label: string; sport: Exclude<SportKey, "all"> }[] = [
  { label: "Football", sport: "football" },
  { label: "NBA", sport: "basketball" },
  { label: "Formula 1", sport: "motorsport" },
  { label: "Tennis", sport: "tennis" },
  { label: "UFC", sport: "esports" },
];

const HANDLE_RE = /^[a-z0-9_]{2,24}$/;

export function OnboardingModal({
  open,
  privyId,
  initialDisplayName = "",
  initialHandle = "",
  walletAddress,
  onClose,
  onComplete,
}: {
  open: boolean;
  privyId: string;
  initialDisplayName?: string;
  initialHandle?: string;
  walletAddress?: string;
  onClose: () => void;
  onComplete: (profile: OnboardingProfile) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [handle, setHandle] = useState(initialHandle);
  const [avatarId, setAvatarId] = useState("av-1");
  const [avatarUrl, setAvatarUrl] = useState("/avatars/av-1.jpg");
  const [favoriteSports, setFavoriteSports] = useState<string[]>(["Football"]);
  const [favoriteClubs, setFavoriteClubs] = useState<string[]>([]);
  const [favoritePlayers, setFavoritePlayers] = useState<string[]>([]);

  // Searchable Teams & Players Index state
  const [indexQuery, setIndexQuery] = useState("");
  const [teams, setTeams] = useState<SearchTeam[]>([]);
  const [athletes, setAthletes] = useState<SearchAthlete[]>([]);
  const [searching, setSearching] = useState(false);

  // Step 3 QR & save state
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [faucetClaimed, setFaucetClaimed] = useState(false);

  useEffect(() => {
    if (!open || !walletAddress) return;
    fetch(`/api/devnet/faucet?wallet=${encodeURIComponent(walletAddress)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const body = asRecord(d);
        if (body.ok === true && body.claimed === true) setFaucetClaimed(true);
      })
      .catch(() => {});
  }, [open, walletAddress]);

  const handleClaimDevnetFaucet = async () => {
    if (!walletAddress || faucetLoading || faucetClaimed) return;
    setFaucetLoading(true);
    try {
      const res = await fetch("/api/devnet/faucet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress }),
      });
      if (res.ok) {
        playFillSound();
        setFaucetClaimed(true);
      }
    } catch {
      // ignore
    } finally {
      setFaucetLoading(false);
    }
  };
  const [saving, setSaving] = useState(false);

  const titleId = useId();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const handleRef = useRef<HTMLInputElement | null>(null);

  // Sync pre-filled Privy values when modal opens
  useEffect(() => {
    if (!open) return;
    if (initialDisplayName) setDisplayName((prev) => prev || initialDisplayName);
    if (initialHandle) {
      const cleaned = initialHandle.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase().slice(0, 24);
      setHandle((prev) => prev || cleaned);
    }
  }, [open, initialDisplayName, initialHandle]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);

  // Query live /api/sports/teams and /api/sports/athletes when on Step 2
  useEffect(() => {
    if (!open || step !== 2) return;
    let alive = true;
    const search = async () => {
      setSearching(true);
      try {
        const q = indexQuery.trim();
        const qs = q ? `?q=${encodeURIComponent(q)}&limit=8` : "?limit=8";
        const [tRes, aRes] = await Promise.all([
          fetch(`/api/sports/teams${qs}`),
          fetch(`/api/sports/athletes${qs}`),
        ]);
        const [tData, aData] = await Promise.all([
          tRes.ok ? tRes.json() : { items: [] },
          aRes.ok ? aRes.json() : { items: [] },
        ]);
        if (!alive) return;
        setTeams(ownArrayField<SearchTeam>(tData, "items") ?? []);
        setAthletes(ownArrayField<SearchAthlete>(aData, "items") ?? []);
      } catch {
        // ignore transient search errors
      } finally {
        if (alive) setSearching(false);
      }
    };
    const timer = setTimeout(() => { void search(); }, 180);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, step, indexQuery]);

  // Generate QR code for Step 3 wallet funding
  useEffect(() => {
    if (!open || step !== 3 || !walletAddress) {
      setQrDataUrl(null);
      return;
    }
    let alive = true;
    QRCode.toDataURL(walletAddress, {
      width: 180,
      margin: 1,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [open, step, walletAddress]);

  if (!open) return null;

  const cleanHandle = handle.replace(/^@/, "").trim().toLowerCase();
  const handleOk = HANDLE_RE.test(cleanHandle);
  const displayOk = displayName.trim().length >= 1;

  const toggleSport = (label: string) => {
    playClickSound();
    setFavoriteSports((list) =>
      list.includes(label) ? list.filter((x) => x !== label) : [...list, label]
    );
  };

  const toggleClub = (name: string) => {
    playClickSound();
    setFavoriteClubs((list) =>
      list.includes(name) ? list.filter((x) => x !== name) : [...list, name].slice(0, 6)
    );
  };

  const togglePlayer = (name: string) => {
    playClickSound();
    setFavoritePlayers((list) =>
      list.includes(name) ? list.filter((x) => x !== name) : [...list, name].slice(0, 6)
    );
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
        ctx.drawImage(
          img,
          (img.width - side) / 2,
          (img.height - side) / 2,
          side,
          side,
          0,
          0,
          256,
          256
        );
        setAvatarUrl(c.toDataURL("image/jpeg", 0.85));
        setAvatarId("custom");
        playFillSound();
      };
      if (typeof reader.result !== "string") return;
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const finish = async () => {
    setSaving(true);
    const finalHandle = cleanHandle || "spartan";
    const finalDisplay = displayName.trim() || finalHandle;
    const finalSports = favoriteSports.length ? favoriteSports : ["Football"];

    const profile: OnboardingProfile = {
      handle: finalHandle,
      displayName: finalDisplay,
      avatarId,
      avatarUrl,
      favoriteSports: finalSports,
      favoriteClubs,
      favoritePlayers,
      experience: "weekend",
      platforms: [],
      completedAt: new Date().toISOString(),
    };

    try {
      await Promise.allSettled([
        fetch("/api/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: finalHandle,
            displayName: finalDisplay,
            bio: "",
            avatarUrl,
            favoriteClubs,
            favoritePlayers,
            favoriteSports: finalSports,
            referralCode: `SPARTA-${finalHandle.toUpperCase().slice(0, 8)}`,
          }),
        }),
        fetch("/api/onboarding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
        }),
      ]);

      try {
        localStorage.setItem(`sparta_onboarded_${privyId}`, "1");
        localStorage.setItem("sparta_owner_profile_v1", JSON.stringify(profile));
      } catch {
        // ignore storage errors
      }
      playFillSound();
      onComplete(profile);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-fill-pop relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:max-w-[480px] sm:rounded-2xl"
      >
        {/* Top Progress Bar */}
        <div className="flex items-center gap-3 px-6 pt-6">
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  n <= step ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding"
            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        {/* Step Body */}
        <div className="overflow-y-auto px-6 pb-4 pt-3">
          {step === 1 ? (
            <>
              <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Step 1 of 3 · Profile &amp; Avatar
              </p>
              <h2
                id={titleId}
                className="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
              >
                Set up your SPARTA profile
              </h2>
              <p className="mt-1 text-[14px] text-[var(--muted)]">
                Pre-filled from your connected account. Pick a studio PFP or upload your own photo.
              </p>

              {/* Avatar Selection + Custom 256x256 JPEG Upload */}
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ink)]">Profile Picture</span>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--ink)] hover:border-[var(--accent)]"
                  >
                    <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Upload Photo
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  {DEFAULT_AVATAR_PACKS.map((av, i) => {
                    const selected = avatarId === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setAvatarId(av.id);
                          setAvatarUrl(av.src);
                        }}
                        aria-pressed={selected}
                        aria-label={`Studio Avatar ${i + 1}`}
                        className={`relative rounded-full p-[3px] transition ${
                          selected
                            ? "ring-2 ring-[var(--accent)]"
                            : "ring-1 ring-transparent hover:ring-[var(--border)]"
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
                  {avatarId === "custom" && (
                    <div className="relative rounded-full p-[3px] ring-2 ring-[var(--accent)]">
                      <img
                        src={avatarUrl}
                        alt="Uploaded profile avatar"
                        width={56}
                        height={56}
                        className="h-14 w-14 rounded-full object-cover"
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[var(--accent)] text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Display Name */}
              <div className="mt-5">
                <label htmlFor={`${titleId}-name`} className="text-xs font-bold text-[var(--ink)]">
                  Display Name
                </label>
                <input
                  id={`${titleId}-name`}
                  value={displayName}
                  onChange={(e) => { setDisplayName(e.target.value); }}
                  maxLength={48}
                  placeholder="Your display name"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-semibold text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {/* Handle */}
              <div className="mt-4">
                <label htmlFor={`${titleId}-handle`} className="text-xs font-bold text-[var(--ink)]">
                  Handle
                </label>
                <div
                  className={`mt-1.5 flex h-11 items-center gap-1 rounded-xl border bg-[var(--surface-2)] px-3.5 transition focus-within:border-[var(--accent)] ${
                    cleanHandle && !handleOk ? "border-[var(--no)]" : "border-[var(--border)]"
                  }`}
                >
                  <span className="text-sm font-semibold text-[var(--muted)]">@</span>
                  <input
                    ref={handleRef}
                    id={`${titleId}-handle`}
                    value={handle}
                    onChange={(e) => { setHandle(e.target.value); }}
                    maxLength={24}
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="your_handle"
                    className="h-full w-full bg-transparent text-sm font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                  />
                </div>
                <p
                  className={`mt-1.5 text-xs ${
                    cleanHandle && !handleOk ? "text-[var(--no-ink)]" : "text-[var(--muted)]"
                  }`}
                >
                  {cleanHandle.length === 0
                    ? "2–24 lowercase letters, numbers, or _."
                    : handleOk
                      ? "Handle looks good."
                      : "Use 2–24 lowercase letters, numbers, or _."}
                </p>
              </div>
            </>
          ) : step === 2 ? (
            <>
              <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Step 2 of 3 · Sports, Teams &amp; Players
              </p>
              <h2
                id={titleId}
                className="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
              >
                Personalize your live feed
              </h2>
              <p className="mt-1 text-[14px] text-[var(--muted)]">
                Pick your favorite sports and search clubs &amp; athletes to follow.
              </p>

              {/* Sports Grid */}
              <div className="mt-4 flex flex-wrap gap-2">
                {SPORTS.map(({ label, sport }) => {
                  const active = favoriteSports.includes(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => { toggleSport(label); }}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <SportIllustration
                        sport={sport}
                        size={15}
                        className={active ? "text-[var(--accent)]" : "text-[var(--muted)]"}
                      />
                      {label}
                      {active && <Check className="h-3.5 w-3.5 text-[var(--accent)]" />}
                    </button>
                  );
                })}
              </div>

              {/* Searchable Teams & Players Index */}
              <div className="mt-4">
                <label className="text-xs font-bold text-[var(--ink)]">
                  Search Teams &amp; Players Index
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 focus-within:border-[var(--accent)]">
                  <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                  <input
                    type="text"
                    value={indexQuery}
                    onChange={(e) => { setIndexQuery(e.target.value); }}
                    placeholder="Search Arsenal, Lakers, Ferrari, Saka, Tatum, Alcaraz..."
                    className="w-full bg-transparent text-xs font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                  />
                  {indexQuery && (
                    <button
                      type="button"
                      onClick={() => { setIndexQuery(""); }}
                      className="text-[11px] font-bold text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Chips */}
              {(favoriteClubs.length > 0 || favoritePlayers.length > 0) && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {favoriteClubs.map((c) => (
                    <button
                      key={`club-${c}`}
                      type="button"
                      onClick={() => { toggleClub(c); }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {c}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                  {favoritePlayers.map((p) => (
                    <button
                      key={`player-${p}`}
                      type="button"
                      onClick={() => { togglePlayer(p); }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--yes)] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {p}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              {/* Live Search Results: Teams */}
              <div className="mt-4 space-y-3">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Teams {searching ? "· Searching..." : ""}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {teams.slice(0, 8).map((t) => {
                      const selected = favoriteClubs.includes(t.name);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => { toggleClub(t.name); }}
                          className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:border-[var(--accent)]"
                          }`}
                        >
                          {selected ? "✓ " : "+ "}
                          {t.name}
                        </button>
                      );
                    })}
                    {!searching && teams.length === 0 && (
                      <span className="text-xs text-[var(--muted)]">No matching teams</span>
                    )}
                  </div>
                </div>

                {/* Live Search Results: Players */}
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Players &amp; Athletes
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {athletes.slice(0, 8).map((a) => {
                      const selected = favoritePlayers.includes(a.fullName);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => { togglePlayer(a.fullName); }}
                          className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                            selected
                              ? "border-[var(--yes)] bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:border-[var(--yes)]"
                          }`}
                        >
                          {selected ? "✓ " : "+ "}
                          {a.fullName}
                        </button>
                      );
                    })}
                    {!searching && athletes.length === 0 && (
                      <span className="text-xs text-[var(--muted)]">No matching players</span>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-[12px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Step 3 of 3 · Fund Solana Wallet
              </p>
              <h2
                id={titleId}
                className="mt-1 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]"
              >
                Ready for live 1-click trading
              </h2>
              <p className="mt-1 text-[14px] text-[var(--muted)]">
                Scan or copy your embedded Solana address to deposit USDC or SOL — or claim Starter Funds below.
              </p>

              {walletAddress ? (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--yes-ink)]">
                      <Shield className="h-3 w-3" /> Solana Devnet · SPARTA USDC / SOL
                    </span>
                  </div>
                  {qrDataUrl && (
                    <div className="my-3 flex flex-col items-center">
                      <div className="rounded-2xl border border-[var(--border)] bg-white p-2.5 shadow-xs">
                        <img
                          src={qrDataUrl}
                          alt="Solana Devnet wallet QR code"
                          width={160}
                          height={160}
                          className="h-40 w-40 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                    <code className="truncate font-mono text-xs font-bold text-[var(--ink)]">
                      {walletAddress}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void copyText(walletAddress).then((ok) => {
                          if (!ok) return;
                          playClickSound();
                          setCopied(true);
                          setTimeout(() => { setCopied(false); }, 1800);
                        });
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-white"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={faucetLoading || faucetClaimed}
                    onClick={() => void handleClaimDevnetFaucet()}
                    className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition ${
                      faucetClaimed
                        ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                        : "bg-[var(--accent)] text-white hover:brightness-110"
                    }`}
                  >
                    {faucetClaimed
                      ? "Starter Funds Claimed · 0.2 SOL + $1,000 Beta USDC"
                      : faucetLoading
                        ? "Sending Starter Funds..."
                        : "Starter Funds · 0.2 SOL + $1,000 Beta USDC (1× per account)"}
                  </button>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 text-center text-xs text-[var(--muted)]">
                  Your embedded Solana wallet will be provisioned automatically when you deposit.
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center gap-3 border-t border-[var(--border)] px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {step === 1 ? (
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-full px-4 text-sm font-semibold text-[var(--muted)] transition hover:text-[var(--ink)]"
            >
              Later
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setStep((s) => (s === 3 ? 2 : 1)); }}
              className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-[var(--ink-2)] transition hover:bg-[var(--surface-2)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              disabled={step === 1 ? !handleOk || !displayOk : favoriteSports.length === 0}
              onClick={() => {
                playClickSound();
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="ml-auto inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-6 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void finish()}
              className="ml-auto inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-6 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Finish & Enter Feed"}
              <Check className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
