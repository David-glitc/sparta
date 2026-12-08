"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Copy,
  Gift,
  Edit2,
  RefreshCw,
  Share2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from "@/components/icons";
import { DEFAULT_AVATAR_PACKS, PackAvatar } from "./AvatarPacks";
import { ClubPlayerCards } from "./ClubPlayerCards";
import { DepositModal } from "./DepositModal";
import { EquityCurveChart } from "./EquityCurveChart";
import { PnlCardStudio } from "./PnlCardStudio";
import { PwaInstallPill } from "./PwaInstallPill";
import { isSoundMuted, playClickSound, playFillSound, setSoundMuted } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import { asRecord, optionalString, ownApiBody, ownArrayField } from "@/lib/json-guards";
import type { OrdersResponse, ProfileResponse, WalletResponse } from "@/lib/api-responses";

const CLUB_PRESETS = ["Arsenal", "Real Madrid", "Bayern Munich", "Chelsea", "Boston Celtics", "Scuderia Ferrari"];
const PLAYER_PRESETS = ["Bukayo Saka", "Jayson Tatum", "Lewis Hamilton", "Carlos Alcaraz", "Cole Palmer", "Ilia Topuria"];

interface LiveOrderRow {
  id: string;
  marketId: string;
  marketQuestion: string;
  sport: string;
  outcome: string;
  amountUsd: number;
  shares: number;
  avgPrice: number;
  currentPrice: number;
  creatorHandle: string;
  creatorFeeUsd: number;
  createdAt: string;
}

interface LiveNewsRow {
  id: string;
  sport: string;
  headline: string;
  description: string;
  publishedAt: string;
  url: string;
}

export function OwnerProfileClient() {
  const { ready, authenticated, user: privyUser, login } = usePrivy();
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("/avatars/av-1.jpg");
  const [favoriteClubs, setFavoriteClubs] = useState<string[]>([]);
  const [favoritePlayers, setFavoritePlayers] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Real Live On-Chain Balance, Live D1 Orders & Live Sports News (Zero Mock Soup!)
  const [walletAddress, setWalletAddress] = useState<string | undefined>(undefined);
  const [usdcBalance, setUsdcBalance] = useState<number>(0);
  const [solBalance, setSolBalance] = useState<number>(0);
  const [syncingWallet, setSyncingWallet] = useState(false);
  const [liveOrders, setLiveOrders] = useState<LiveOrderRow[]>([]);
  const [liveNews, setLiveNews] = useState<LiveNewsRow[]>([]);
  const [rightTab, setRightTab] = useState<"orders" | "news" | "rebates">("orders");

  const fileRef = useRef<HTMLInputElement | null>(null);

  // Sync Privy wallet & identity automatically
  useEffect(() => {
    if (!ready || !authenticated || !privyUser) return;
    const solAcc =
      privyUser.linkedAccounts.find(
        (a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana"
      ) || privyUser.linkedAccounts.find((a) => a.type === "wallet");
    const addr =
      (solAcc && "address" in solAcc ? solAcc.address : undefined) ||
      privyUser.wallet?.address;
    if (addr) setWalletAddress(addr);

    const email = privyUser.email?.address || privyUser.google?.email;
    const twitterHandle = privyUser.twitter?.username;
    const nextDisplay =
      privyUser.google?.name ||
      privyUser.twitter?.name ||
      (email ? email.split("@")[0] : undefined) ||
      (addr ? `Player ${addr.slice(0, 4)}` : "Spartan");
    const nextHandle = (
      twitterHandle ||
      (email ? email.split("@")[0] : undefined) ||
      (addr ? `sol_${addr.slice(0, 6).toLowerCase()}` : "spartan")
    )
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 18);

    setHandle((prev) => prev || nextHandle || "spartan");
    setDisplayName((prev) => prev || nextDisplay);
  }, [ready, authenticated, privyUser]);

  const syncLiveBalance = useCallback(async (addr: string) => {
    setSyncingWallet(true);
    try {
      const res = await fetch(`/api/solana?address=${encodeURIComponent(addr)}`);
      const data = ownApiBody<WalletResponse>(await res.json());
      if (res.ok && data.ok && data.wallet) {
        setUsdcBalance(data.wallet.usdcBalance);
        setSolBalance(data.wallet.solBalance);
      }
    } catch {
      // ignore
    } finally {
      setSyncingWallet(false);
    }
  }, []);

  useEffect(() => {
    if (!walletAddress) {
      setUsdcBalance(0);
      setSolBalance(0);
      setLiveOrders([]);
      return;
    }
    void syncLiveBalance(walletAddress);
    fetch(`/api/orders?wallet=${encodeURIComponent(walletAddress)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const d = ownApiBody<OrdersResponse>(json);
        setLiveOrders(Array.isArray(d.orders) ? d.orders : []);
      })
      .catch(() => {
        setLiveOrders([]);
      });
  }, [walletAddress, syncLiveBalance]);

  useEffect(() => {
    setMuted(isSoundMuted());
    try {
      const savedUser = localStorage.getItem("sparta_privy_user_v2");
      if (savedUser) {
        const u = asRecord(JSON.parse(savedUser));
        const savedWallet = optionalString(u.walletAddress);
        const savedHandle = optionalString(u.handle);
        const savedName = optionalString(u.displayName);
        // Older builds stored a demo user here; drop it rather than show it as the owner.
        if (savedWallet === "7xSP...9kR2" || savedWallet?.includes("...") || savedHandle === "alex_sports") {
          localStorage.removeItem("sparta_privy_user_v2");
        } else {
          if (savedWallet) {
            setWalletAddress((prev) => prev || savedWallet);
          }
          if (savedHandle) {
            setHandle((prev) => prev || savedHandle);
          }
          if (savedName && savedName !== "Alex Rivera") {
            setDisplayName((prev) => prev || savedName);
          }
        }
      }
    } catch {
      // ignore
    }

    fetch("/api/news")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const items = ownArrayField<LiveNewsRow>(d, "items");
        if (items) setLiveNews(items);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!handle) return;
    fetch(`/api/profile?handle=${encodeURIComponent(handle)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const { profile } = ownApiBody<ProfileResponse>(json);
        if (profile) {
          if (profile.displayName) setDisplayName(profile.displayName);
          if (profile.bio) setBio(profile.bio);
          if (profile.avatarUrl) setAvatarUrl(profile.avatarUrl);
          if (profile.favoriteClubs.length) setFavoriteClubs(profile.favoriteClubs);
          if (profile.favoritePlayers.length) setFavoritePlayers(profile.favoritePlayers);
        }
      })
      .catch(() => {});
  }, [handle]);

  const referralCode = `SPARTA-${handle.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8) || "PRO"}`;
  const positionsValueUsd = liveOrders.reduce(
    (sum, o) => sum + o.shares * o.currentPrice,
    0
  );
  const totalPortfolioUsd = Number((usdcBalance + positionsValueUsd).toFixed(2));
  const totalOrderVolume = liveOrders.reduce((s, o) => s + o.amountUsd, 0);
  const estimatedRebateUsd = Number((totalOrderVolume * 0.01 * 0.15).toFixed(2));

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    playClickSound();
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item].slice(0, 6));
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
        setAvatarUrl(c.toDataURL("image/jpeg", 0.85));
        playFillSound();
      };
      if (typeof reader.result !== "string") return;
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async () => {
    setSaving(true);
    setSaveError(null);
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
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setSaveError("Couldn't save your profile. Try again.");
        return;
      }
      playFillSound();
      setSavedNotice(true);
      setTimeout(() => {
        setSavedNotice(false);
        setEditOpen(false);
      }, 900);
    } catch {
      setSaveError("Couldn't save your profile. Check your connection and try again.");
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

  if (ready && !authenticated && !walletAddress) {
    return (
      <div className="mx-auto max-w-[1200px] space-y-4 pb-24 lg:pb-12">
        <div className="flex items-center gap-2">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
            Live Portfolio &amp; Profile
          </span>
        </div>

        <section className="gloss-card squircle-lg mx-auto max-w-lg p-8 text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Sign in with X or Google to view your Portfolio &amp; Profile
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Connect Google, X, Email, or an embedded Solana wallet to track live USDC balances, open positions, rebates, and your public predictor profile.
          </p>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              login();
            }}
            className="gloss-cta mt-6 inline-flex items-center justify-center rounded-full px-6 py-3 text-sm font-extrabold"
          >
            Sign In with X or Google
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-4 pb-24 lg:pb-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
            Live Portfolio &amp; Profile
          </span>
        </div>
        <div className="flex items-center gap-2">
          <PwaInstallPill compact />
          <button
            type="button"
            onClick={toggleSound}
            className="gloss-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[var(--ink-2)]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--yes)]" />}
            <span className="hidden sm:inline">{muted ? "Muted" : "SFX On"}</span>
          </button>
        </div>
      </div>

      {/* SOLID PROFILE BANNER & IDENTITY HEADER */}
      <section className="gloss-card overflow-hidden rounded-2xl">
        <div
          className="relative h-28 w-full sm:h-32"
          style={{
            backgroundImage: "linear-gradient(120deg, #0F172A 0%, #1E293B 55%, #172554 100%)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setEditOpen(true);
            }}
            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-black/80"
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit Profile
          </button>
        </div>

        <div className="px-5 pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="relative -mt-10 shrink-0">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-20 w-20 rounded-full border-4 border-[var(--surface)] bg-[var(--surface-2)] object-cover"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-md"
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
                <h1 className="truncate text-xl font-extrabold tracking-tight text-[var(--ink)]">
                  {displayName}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--muted)]">
                  <span>@{handle}</span>
                  {walletAddress && (
                    <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--ink-2)]">
                      {walletAddress.slice(0, 5)}…{walletAddress.slice(-5)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void copyText(`https://sparta.kierkegaard.space/u/${encodeURIComponent(handle)}`).then((ok) => {
                    if (!ok) return;
                    playClickSound();
                    setNotice("Public profile link copied");
                    setTimeout(() => { setNotice(null); }, 2000);
                  });
                }}
                className="gloss-surface flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink)]"
                title="Share public profile"
              >
                <Share2 className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setEditOpen(true);
                }}
                className="gloss-surface h-9 rounded-xl px-4 text-xs font-extrabold text-[var(--ink)]"
              >
                Edit profile
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setDepositOpen(true);
                }}
                className="gloss-cta h-9 rounded-xl px-4 text-xs font-extrabold"
              >
                Deposit USDC
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[var(--yes)]" /> {liveOrders.length} live orders
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Solana Mainnet
            </span>
            <Link
              href={`/u/${encodeURIComponent(handle)}`}
              className="inline-flex items-center gap-1 font-bold text-[var(--accent)] hover:underline"
            >
              Public page <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {bio && (
            <p className="mt-2.5 max-w-2xl text-xs font-medium leading-relaxed text-[var(--ink-2)]">
              {bio}
            </p>
          )}

          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <ClubPlayerCards clubs={favoriteClubs} players={favoritePlayers} />
          </div>
        </div>
      </section>

      {notice && (
        <div className="rounded-xl border border-[var(--yes)]/35 bg-[var(--yes-soft)] px-4 py-2.5 text-xs font-extrabold text-[var(--yes-ink)]">
          {notice}
        </div>
      )}

      {/* 2-COLUMN LIVE PORTFOLIO GRID */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN (5 cols): Live Equity + Real On-Chain USDC Cash + Positions */}
        <div className="space-y-4 lg:col-span-5">
          <EquityCurveChart
            currentValueUsd={totalPortfolioUsd}
            subtitle="Live USDC + open positions"
          />

          {/* Real Solana Mainnet Cash Vault */}
          <div className="gloss-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-base font-extrabold text-[var(--ink)]">
                  $
                </div>
                <div className="tabular-nums">
                  <div className="text-[11px] font-bold text-[var(--muted)]">
                    Mainnet USDC Cash
                  </div>
                  <div className="text-lg font-extrabold text-[var(--ink)]">
                    ${usdcBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] font-bold text-[var(--muted)]">
                    {solBalance.toFixed(4)} SOL gas balance
                  </div>
                </div>
                <span className="text-[9px] text-[var(--muted)] block mt-0.5">
                  Data by CoinGecko API
                </span>
              </div>

              <div className="flex items-center gap-2">
                {walletAddress && (
                  <button
                    type="button"
                    disabled={syncingWallet}
                    onClick={() => void syncLiveBalance(walletAddress)}
                    className="gloss-surface flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink)]"
                    title="Refresh on-chain balance"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingWallet ? "animate-spin" : ""}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setDepositOpen(true);
                  }}
                  className="gloss-cta rounded-xl px-4 py-2 text-xs font-extrabold"
                >
                  Fund USDC
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 text-xs">
              <div className="tabular-nums">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--muted)]">
                  <Gift className="h-3.5 w-3.5 text-[var(--yes)]" />
                  Daily Rebates (15% tier)
                </div>
                <div className="mt-0.5 font-extrabold text-[var(--yes-ink)]">
                  +${estimatedRebateUsd.toFixed(2)} accrued
                </div>
              </div>
              <span className="text-[10px] font-bold text-[var(--muted)]">
                1% pool &amp; tip fee
              </span>
            </div>
          </div>

          {/* Referral Bar */}
          <div className="gloss-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Referral Code · +5% Extra Rebate
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[var(--ink)]">
                {referralCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void copyText(`https://sparta.kierkegaard.space/app?ref=${referralCode}`).then((ok) => {
                  if (!ok) return;
                  playClickSound();
                  setCopiedCode(true);
                  setTimeout(() => { setCopiedCode(false); }, 1800);
                });
              }}
              className="gloss-cta inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Live Orders + Breaking Sports News + Rebates + PnL Studio */}
        <div className="space-y-4 lg:col-span-7">
          <div className="gloss-card rounded-2xl p-4">
            <div className="flex items-center gap-1 border-b border-[var(--border)] pb-3">
              {(
                [
                  { id: "orders", label: `Live Orders (${liveOrders.length})` },
                  { id: "news", label: `Live Sports News (${liveNews.length})` },
                  { id: "rebates", label: "Rebates & Fees" },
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
                      ? "bg-[var(--ink)] text-[var(--bg)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {rightTab === "orders" && (
              <div className="mt-2 divide-y divide-[var(--border)]">
                {liveOrders.length > 0 ? (
                  liveOrders.map((o) => {
                    const val = o.shares * o.currentPrice;
                    const pnl = val - o.amountUsd;
                    return (
                      <Link
                        key={o.id}
                        href={`/app/market/${encodeURIComponent(o.marketId)}`}
                        className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                            {o.marketQuestion}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold tabular-nums">
                            <span className={o.outcome === "yes" ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"}>
                              {o.outcome.toUpperCase()} · {o.shares.toFixed(1)} sh
                            </span>
                            <span className="text-[var(--muted)]">
                              @ {(o.avgPrice * 100).toFixed(0)}¢ → {(o.currentPrice * 100).toFixed(0)}¢
                            </span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-xs font-extrabold text-[var(--ink)]">${val.toFixed(2)}</div>
                          <div className={`text-[11px] font-extrabold ${pnl >= 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"}`}>
                            {pnl >= 0 ? "+" : "-"}${Math.abs(pnl).toFixed(2)}
                          </div>
                        </div>
                      </Link>
                    );
                  })
                ) : (
                  <div className="py-10 text-center">
                    <p className="text-xs font-bold text-[var(--ink)]">No live orders recorded yet</p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      Claim Starter Funds or explore live sports markets to place your first trade.
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setDepositOpen(true);
                        }}
                        className="gloss-cta rounded-xl px-4 py-2 text-xs font-extrabold"
                      >
                        Fund USDC
                      </button>
                      <Link
                        href="/app"
                        className="gloss-surface rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--ink)]"
                      >
                        Explore Live Markets
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {rightTab === "news" && (
              <div className="mt-2 divide-y divide-[var(--border)]">
                {liveNews.length > 0 ? (
                  liveNews.slice(0, 8).map((n) => (
                    <div key={n.id} className="py-3">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase text-[var(--accent)]">
                        <span>{n.sport}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[var(--muted)]">
                            {new Date(n.publishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          <a
                            href={n.url}
                            target="_blank"
                            rel="noreferrer"
                            title="Open source on ESPN"
                            className="inline-flex items-center gap-0.5 text-[var(--muted)] hover:text-[var(--accent)]"
                          >
                            ESPN <ArrowUpRight className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                      <Link
                        href={`/app/post/${encodeURIComponent(`news-${n.id}`)}`}
                        className="mt-1 block transition hover:opacity-85"
                      >
                        <div className="text-xs font-extrabold text-[var(--ink)] hover:text-[var(--accent)]">
                          {n.headline}
                        </div>
                        {n.description && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--muted)]">
                            {n.description}
                          </p>
                        )}
                      </Link>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-[var(--muted)]">
                    Loading live sports headlines...
                  </div>
                )}
              </div>
            )}

            {rightTab === "rebates" && (
              <div className="mt-3 space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                    <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Tracked Vol</div>
                    <div className="mt-1 text-base font-extrabold text-[var(--ink)]">${totalOrderVolume.toFixed(2)}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                    <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Rebate Tier</div>
                    <div className="mt-1 text-base font-extrabold text-[var(--accent)]">15% Back</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                    <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Accrued</div>
                    <div className="mt-1 text-base font-extrabold text-[var(--yes-ink)]">+${estimatedRebateUsd.toFixed(2)}</div>
                  </div>
                </div>
                <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-[11px] leading-relaxed text-[var(--ink-2)]">
                  Buy/Sell orders carry a <strong>1.0% pool volume fee</strong> (0.1% creator + protocol + daily USDC rebates) and tips carry a <strong>1.0% cumulative daily tip fee</strong>. Registered Market Makers pay <strong>0% maker fees</strong>.
                </p>
              </div>
            )}
          </div>

          <PnlCardStudio
            handle={handle}
            referralCode={referralCode}
            outcome={liveOrders[0] ? (liveOrders[0].outcome.toUpperCase() === "NO" ? "NO" : "YES") : undefined}
            entryCents={liveOrders[0] ? Math.round(liveOrders[0].avgPrice * 100) : undefined}
            currentCents={liveOrders[0] ? Math.round(liveOrders[0].currentPrice * 100) : undefined}
            pnlUsd={Number((positionsValueUsd - totalOrderVolume).toFixed(2))}
            roiPct={totalOrderVolume > 0 ? Number((((positionsValueUsd - totalOrderVolume) / totalOrderVolume) * 100).toFixed(1)) : 0}
            marketQuestion={liveOrders[0]?.marketQuestion || "SPARTA Live Portfolio"}
          />
        </div>
      </div>

      {/* CLEAN STRUCTURED EDIT PROFILE MODAL */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="gloss-card squircle-lg flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">Edit Profile</h2>
                <p className="text-[11px] text-[var(--muted)]">Customize your avatar, bio, clubs &amp; tracked athletes</p>
              </div>
              <button
                type="button"
                onClick={() => { setEditOpen(false); }}
                className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Structured Form Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Section 1: Avatar */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  1 · Profile Picture
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="h-14 w-14 rounded-full border-2 border-[var(--accent)] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="gloss-surface inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[var(--ink)]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Upload Photo
                  </button>
                  <div className="flex items-center gap-1.5">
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
                        <PackAvatar packId={av.id} size={34} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 2: Identity & Bio */}
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  2 · Identity &amp; Bio
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-bold text-[var(--muted)]">Display Name</label>
                    <input
                      value={displayName}
                      onChange={(e) => { setDisplayName(e.target.value); }}
                      maxLength={36}
                      className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[var(--muted)]">Handle</label>
                    <input
                      value={handle}
                      onChange={(e) => { setHandle(e.target.value); }}
                      maxLength={24}
                      className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[var(--muted)]">Bio</label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => { setBio(e.target.value); }}
                    maxLength={200}
                    className="mt-1 w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-medium text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              {/* Section 3: Sports DNA */}
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                  3 · Sports DNA (Clubs &amp; Athletes)
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--muted)]">My Clubs</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {CLUB_PRESETS.map((club) => {
                      const active = favoriteClubs.includes(club);
                      return (
                        <button
                          key={club}
                          type="button"
                          onClick={() => { toggleItem(favoriteClubs, setFavoriteClubs, club); }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          {club}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-[var(--muted)]">Tracked Athletes</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {PLAYER_PRESETS.map((player) => {
                      const active = favoritePlayers.includes(player);
                      return (
                        <button
                          key={player}
                          type="button"
                          onClick={() => { toggleItem(favoritePlayers, setFavoritePlayers, player); }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? "border-[var(--yes)] bg-[var(--yes)] text-white"
                              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)]"
                          }`}
                        >
                          {player}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
              {saveError && (
                <p role="alert" className="mr-auto text-xs font-semibold text-[var(--no-ink)]">
                  {saveError}
                </p>
              )}
              <button
                type="button"
                onClick={() => { setEditOpen(false); }}
                className="gloss-surface rounded-xl px-4 py-2 text-xs font-bold text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveProfile}
                className="gloss-cta rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-50"
              >
                {saving ? "Saving..." : savedNotice ? "Profile Saved ✓" : "Save Profile"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REAL SOLANA MAINNET USDC DEPOSIT MODAL */}
      <DepositModal
        open={depositOpen}
        onClose={() => { setDepositOpen(false); }}
        walletAddress={walletAddress}
        onOpenAuth={() => { login(); }}
        onBalanceSynced={(u, s) => {
          setUsdcBalance(u);
          setSolBalance(s);
        }}
      />
    </div>
  );
}
