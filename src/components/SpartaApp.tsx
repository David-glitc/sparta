"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { DEMO_HANDLE } from "@/lib/session";
import { ArrowUpRight, Award, CheckCircle as BadgeCheck, BarChart2 as BarChart3, Bell, CheckCircle as CheckCircle2, DollarSign as Coins, Compass, Copy, EyeOff, Flame, Heart, MessageCircle, Moon, ChevronsLeft as PanelLeftClose, ChevronsRight as PanelLeftOpen, Plus, Radio, RefreshCw, Repeat as Repeat2, Search, Send, Settings, Share2, Shield as ShieldCheck, Sliders as SlidersHorizontal, Star as Sparkles, Sun, TrendingUp, Award as Trophy, UserPlus, CreditCard as Wallet, Zap } from "@/components/icons";
import {
  AlertItem,
  CreatorAccrual,
  Market,
  Match,
  Position,
  SocialPost,
  VenueCapabilities,
} from "@/lib/types";
import { SpartaLogo } from "./SpartaLogo";
import {
  KalshiIcon,
  PolymarketIcon,
  SolIcon,
  UsdcIcon,
  WorldIcon,
  XLogoIcon,
} from "./BrandIcons";
import type { AuthUser } from "./AuthModal";
import { ClubBadge, SportIllustration } from "./ClubBadge";
import { AsciiMatrixTexture } from "./AsciiMatrixTexture";
import { StardustBackdrop } from "./StardustBackdrop";
import { PackAvatar } from "./AvatarPacks";
import type { OnboardingProfile } from "./OnboardingModal";
import { LIVE_SEASONS, SeasonBanner } from "@/lib/sports-assets";
import { computeOutcomeSignal } from "@/lib/outcome-model";
import { formatMatchScoreBadge } from "@/lib/sports-format";
import { playClickSound, playFillSound, playRefreshSound, playTipSound } from "@/lib/sound";
import { LeaderboardView } from "./LeaderboardView";
import { EquityCurveChart } from "./EquityCurveChart";

// Vercel React Best Practices: dynamic imports for non-critical drawers & heavy subviews
const AuthModal = dynamic(() => import("./AuthModal").then((m) => m.AuthModal), { ssr: false });
const OnboardingModal = dynamic(
  () => import("./OnboardingModal").then((m) => m.OnboardingModal),
  { ssr: false }
);
const NotificationsDrawer = dynamic(
  () => import("./NotificationsDrawer").then((m) => m.NotificationsDrawer),
  { ssr: false }
);
const CopySheet = dynamic(() => import("./CopySheet").then((m) => m.CopySheet), { ssr: false });
const CopyingPanel = dynamic(() => import("./CopyingPanel").then((m) => m.CopyingPanel), { ssr: false });
const MatchCentreDrawer = dynamic(
  () => import("./MatchCentreDrawer").then((m) => m.MatchCentreDrawer),
  { ssr: false }
);
const SeasonDrawer = dynamic(
  () => import("./SeasonDrawer").then((m) => m.SeasonDrawer),
  { ssr: false }
);
const MarketDetailDrawer = dynamic(
  () => import("./MarketDetailDrawer").then((m) => m.MarketDetailDrawer),
  { ssr: false }
);
const CreateMarketFlow = dynamic(
  () => import("./CreateMarketFlow").then((m) => m.CreateMarketFlow),
  { ssr: false }
);

type AppTab = "feed" | "matches" | "leaderboard" | "create" | "portfolio" | "rewards" | "settings";
type FeedFilter = "for-you" | "hot-takes" | "live";
type PayToken = "USDC" | "SOL";

export interface FeedPayload {
  matches: Match[];
  markets: Market[];
  posts: SocialPost[];
  positions: Position[];
  accruals: CreatorAccrual[];
  alerts: AlertItem[];
  venues: VenueCapabilities[];
}

interface ToastNotice {
  id: string;
  title: string;
  subtitle: string;
  tone: "yes" | "gold" | "accent";
}

const SOL_PRICE_USD = 185; // Reference display conversion for SOL stakes

export function SpartaApp({
  initialTab = "feed",
  initialFeed = null,
}: {
  initialTab?: AppTab;
  initialFeed?: FeedPayload | null;
}) {
  const [tab, setTab] = useState<AppTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("for-you");
  const [sportFilter, setSportFilter] = useState<"all" | "football" | "basketball" | "motorsport" | "tennis" | "esports">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dark, setDark] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [localAlerts, setLocalAlerts] = useState<AlertItem[]>([]);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingProfile, setOnboardingProfile] = useState<OnboardingProfile | null>(null);
  const [hideBalance, setHideBalance] = useState(false);
  const [userBalanceUsd, setUserBalanceUsd] = useState<number>(1240.5);

  // User & Settings
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [payToken, setPayToken] = useState<PayToken>("USDC");
  const [defaultStakeUsd, setDefaultStakeUsd] = useState<number>(25);
  const [slippagePct, setSlippagePct] = useState<number>(1.0);
  const [oneClickEnabled, setOneClickEnabled] = useState<boolean>(true);
  const [liveAlertsEnabled, setLiveAlertsEnabled] = useState<boolean>(true);

  // Data (hydrated instantly from SSR initialFeed — zero blank skeleton flash!)
  const [feed, setFeed] = useState<FeedPayload | null>(initialFeed);
  const [loading, setLoading] = useState(!initialFeed);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selectedMarketDetail, setSelectedMarketDetail] = useState<Market | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  // Social Feed Interactions
  const [postBody, setPostBody] = useState("");
  const [taggedMarketId, setTaggedMarketId] = useState("");
  const [posting, setPosting] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [repostedIds, setRepostedIds] = useState<Record<string, boolean>>({});
  const [followedHandles, setFollowedHandles] = useState<Record<string, boolean>>({
    touchline: true,
    xg_oracle: true,
  });
  const [tipOpenPostId, setTipOpenPostId] = useState<string | null>(null);
  const [postTipBoostUsd, setPostTipBoostUsd] = useState<Record<string, number>>({});
  const [claimableRebateUsd, setClaimableRebateUsd] = useState(14.85);
  const [portfolioStatusTab, setPortfolioStatusTab] = useState<"open" | "closed">("open");
  const [selectedSeason, setSelectedSeason] = useState<SeasonBanner | null>(null);
  const [copyLeader, setCopyLeader] = useState<string | null>(null);
  const [copyRefresh, setCopyRefresh] = useState(0);

  // Create Market pre-fill state (for Hot Take -> Market conversion)
  const [createQuestion, setCreateQuestion] = useState("Cole Palmer to score or assist vs Liverpool?");
  const [createRule, setCreateRule] = useState(
    "Resolves YES if the player records a goal or official assist in regular time."
  );
  const [creatingMarket, setCreatingMarket] = useState(false);

  const showToast = useCallback((title: string, subtitle: string, tone: ToastNotice["tone"] = "yes") => {
    const id = String(Date.now());
    setToast({ id, title, subtitle, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try {
      const qParam = new URLSearchParams(window.location.search).get("q");
      if (qParam) setSearchQuery(qParam);
      const savedCollapsed = localStorage.getItem("sparta_sidebar_collapsed");
      if (savedCollapsed === "1") setSidebarCollapsed(true);
      const savedOnb = localStorage.getItem("sparta_onboarding_v1");
      if (savedOnb) {
        setOnboardingProfile(JSON.parse(savedOnb));
      } else if (!localStorage.getItem("sparta_onboarding_dismissed")) {
        setTimeout(() => setOnboardingOpen(true), 900);
      }
      const savedUser = localStorage.getItem("sparta_privy_user_v2");
      if (savedUser) setUser(JSON.parse(savedUser));
      const savedPrefs = localStorage.getItem("sparta_prefs_v2");
      if (savedPrefs) {
        const p = JSON.parse(savedPrefs);
        if (p.payToken) setPayToken(p.payToken);
        if (p.defaultStakeUsd) setDefaultStakeUsd(p.defaultStakeUsd);
        if (p.slippagePct) setSlippagePct(p.slippagePct);
        if (typeof p.oneClickEnabled === "boolean") setOneClickEnabled(p.oneClickEnabled);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "sparta_prefs_v2",
        JSON.stringify({ payToken, defaultStakeUsd, slippagePct, oneClickEnabled })
      );
    } catch {
      // ignore
    }
  }, [payToken, defaultStakeUsd, slippagePct, oneClickEnabled]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("sparta_theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
  };

  const handleSignIn = (u: AuthUser) => {
    setUser(u);
    try {
      localStorage.setItem("sparta_privy_user_v2", JSON.stringify(u));
    } catch {
      // ignore
    }
    showToast(`Signed in as @${u.handle}`, "Ready for 1-click USDC & SOL predictions", "accent");
  };

  const handleSignOut = () => {
    setUser(null);
    try {
      localStorage.removeItem("sparta_privy_user_v2");
    } catch {
      // ignore
    }
  };

  const loadFeed = useCallback(async () => {
    try {
      const res = await fetch("/api/feed", { cache: "no-store" });
      if (res.ok) {
        setFeed((await res.json()) as FeedPayload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
    const id = setInterval(loadFeed, 25_000);
    return () => clearInterval(id);
  }, [loadFeed]);

  const matchMap = useMemo(
    () => new Map((feed?.matches ?? []).map((m) => [m.id, m])),
    [feed?.matches]
  );

  const marketMap = useMemo(
    () => new Map((feed?.markets ?? []).map((m) => [m.id, m])),
    [feed?.markets]
  );

  const filteredPosts = useMemo(() => {
    let list = feed?.posts ?? [];
    if (feedFilter === "hot-takes") list = list.filter((p) => p.taggedMarketIds.length === 0);
    if (feedFilter === "live") list = list.filter((p) => p.taggedMarketIds.length > 0);
    if (sportFilter !== "all") {
      list = list.filter((p) => {
        if (p.taggedMarketIds.length === 0) return sportFilter === "football";
        return p.taggedMarketIds.some((mid) => marketMap.get(mid)?.sport === sportFilter);
      });
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const hay = [
          p.body,
          p.authorHandle,
          p.authorName,
          ...p.taggedMarketIds.map((mid) => {
            const mk = marketMap.get(mid);
            return mk ? `${mk.question} ${mk.league}` : "";
          }),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }, [feed?.posts, feedFilter, sportFilter, searchQuery, marketMap]);

  const handleCashOutPosition = async (pos: Position) => {
    const idemKey = `sparta_sell_${pos.id}_${Date.now()}`;
    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          marketId: pos.marketId,
          side: "sell",
          outcome: pos.outcome,
          type: "market",
          amountUsd: Math.max(1, Number(pos.marketValueUsd.toFixed(2))),
          maxSlippageBps: Math.round(slippagePct * 100),
          mode: "simulation",
          traderHandle: user?.handle || DEMO_HANDLE,
        }),
      });
      setUserBalanceUsd((b) => Number((b + pos.marketValueUsd).toFixed(2)));
      setFeed((prev) =>
        prev ? { ...prev, positions: prev.positions.filter((x) => x.id !== pos.id) } : prev
      );
      showToast(
        `Cashed Out · +$${pos.marketValueUsd.toFixed(2)} USDC`,
        `Closed ${pos.outcome.toUpperCase()} (${pos.shares.toFixed(1)} shares) at market`,
        "yes"
      );
    } catch {
      showToast("Cash out failed", "Please try again", "gold");
    }
  };

  /**
   * True 1-Click Instant Order Execution
   */
  const executeOneClickOrder = async (market: Market, outcome: "yes" | "no") => {
    const idemKey = `sparta_1c_${market.id}_${outcome}_${Date.now()}`;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idemKey,
        },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          marketId: market.id,
          side: "buy",
          outcome,
          type: "market",
          amountUsd: defaultStakeUsd,
          maxSlippageBps: Math.round(slippagePct * 100),
          walletAddress: user?.walletAddress,
          mode: user?.walletAddress ? "solana-devnet" : "simulation",
          traderHandle: user?.handle || DEMO_HANDLE,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");

      const displayAmount =
        payToken === "SOL"
          ? `${(defaultStakeUsd / SOL_PRICE_USD).toFixed(3)} SOL`
          : `$${defaultStakeUsd} USDC`;

      playFillSound();
      showToast(
        `Instant Fill · ${outcome.toUpperCase()} @ ${(data.averagePrice * 100).toFixed(0)}¢`,
        `${displayAmount} → ${Number(data.shares).toFixed(1)} shares · Max win $${Number(data.shares).toFixed(2)}`,
        "yes"
      );
      setUserBalanceUsd((b) => Math.max(0, Number((b - defaultStakeUsd).toFixed(2))));
      setLocalAlerts((prev) => [
        {
          id: `fill_${Date.now()}`,
          type: "fill",
          title: `Filled ${outcome.toUpperCase()} @ ${(data.averagePrice * 100).toFixed(0)}¢`,
          body: `${displayAmount} on "${market.question}" → Max payout $${Number(data.shares).toFixed(2)}`,
          marketId: market.id,
          priority: "high",
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
      await loadFeed();
    } catch (err) {
      showToast(
        "Order could not fill",
        err instanceof Error ? err.message : "Try again",
        "gold"
      );
    }
  };

  /**
   * Send Tip directly from the Feed in USDC or SOL (1% cumulative daily tip fee + rebates)
   */
  const sendTip = async (toHandle: string, amountUsd: number, postId?: string) => {
    const amount = payToken === "SOL" ? Number((amountUsd / SOL_PRICE_USD).toFixed(3)) : amountUsd;
    setTipOpenPostId(null);
    if (postId) {
      setPostTipBoostUsd((prev) => ({
        ...prev,
        [postId]: Number(((prev[postId] ?? 0) + amountUsd).toFixed(2)),
      }));
    }
    const rebateBack = Number((amountUsd * 0.01 * 0.15).toFixed(2));
    setClaimableRebateUsd((prev) => Number((prev + Math.max(0.02, rebateBack)).toFixed(2)));
    try {
      await fetch("/api/tips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toHandle, amount, token: payToken }),
      });
      playTipSound();
      showToast(
        `Tipped @${toHandle} · $${amountUsd.toFixed(2)}`,
        `99% to creator · 1% daily tip fee · +$${Math.max(0.02, rebateBack).toFixed(2)} rebate`,
        "gold"
      );
      await loadFeed();
    } catch {
      showToast("Tip failed", "Please try again", "gold");
    }
  };

  /**
   * Convert any Hot Take in the feed directly into a Creator Market!
   */
  const turnTakeIntoMarket = (post: SocialPost) => {
    const cleanQ = post.body
      .replace(/^hot take:\s*/i, "")
      .replace(/\.$/, "")
      .trim();
    setCreateQuestion(cleanQ.endsWith("?") ? cleanQ : `${cleanQ}?`);
    setCreateRule(`Resolves YES if "${cleanQ}" occurs per official competition match report.`);
    setTab("create");
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postBody.trim()) return;
    setPosting(true);
    try {
      await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorHandle: user?.handle || "alex_sports",
          authorName: user?.displayName || "Alex Rivera",
          body: postBody,
          taggedMarketIds: taggedMarketId ? [taggedMarketId] : [],
        }),
      });
      setPostBody("");
      setTaggedMarketId("");
      showToast("Take published", "Live in the SPARTA feed", "accent");
      await loadFeed();
    } finally {
      setPosting(false);
    }
  };

  const handleCommitVault = async (
    market: Market,
    outcome: "yes" | "no",
    amount: number,
    launchNow: boolean = false
  ) => {
    await fetch("/api/forge", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketId: market.id, outcome, amountUsd: amount, launchNow }),
    });
    showToast(
      launchNow ? "Community Pool Opened!" : `Backed ${outcome.toUpperCase()}`,
      launchNow ? "Live trading is now open" : `Added $${amount} ${payToken} to pool`,
      "yes"
    );
    await loadFeed();
  };

  const formatStakeChip = (usd: number) =>
    payToken === "SOL" ? `${(usd / SOL_PRICE_USD).toFixed(2)} SOL` : `$${usd}`;

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      localStorage.setItem("sparta_sidebar_collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ElementType }> = [
    { id: "feed", label: "Feed", icon: Compass },
    { id: "matches", label: "Live Matches", icon: Radio },
    { id: "create", label: "Create Market", icon: Flame },
    { id: "portfolio", label: "Portfolio", icon: Wallet },
    { id: "rewards", label: "Creator Rewards", icon: Award },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const allAlerts = useMemo(
    () => [...localAlerts, ...(feed?.alerts ?? [])],
    [localAlerts, feed?.alerts]
  );
  const unreadAlertCount = useMemo(
    () => allAlerts.filter((a) => !a.read).length,
    [allAlerts]
  );

  const handleMarkAllRead = () => {
    setLocalAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    setFeed((prev) =>
      prev ? { ...prev, alerts: prev.alerts.map((a) => ({ ...a, read: true })) } : prev
    );
  };

  return (
    <div className="flex items-start gap-6">
        {/* CENTER COLUMN — Default X-Like Social Feed & Active Views */}
        <main className="relative z-10 min-w-0 flex-1 space-y-4 pb-24 lg:pb-12">
          {loading && !feed ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="gloss-card squircle-lg space-y-3 p-5">
                  <div className="flex items-center gap-3">
                    <div className="skeleton-shimmer h-10 w-10 rounded-full" />
                    <div className="space-y-1.5">
                      <div className="skeleton-shimmer h-3.5 w-32 rounded-full" />
                      <div className="skeleton-shimmer h-2.5 w-20 rounded-full" />
                    </div>
                  </div>
                  <div className="skeleton-shimmer h-4 w-full rounded-full" />
                  <div className="skeleton-shimmer h-24 w-full rounded-2xl" />
                </div>
              ))}
            </div>
          ) : tab === "feed" ? (
            <>
              {/* X-Style Sticky Feed Tabs + Quick 1-Click Bar */}
              <div className="gloss-card squircle-md sticky top-16 z-30 flex flex-wrap items-center justify-between gap-2 px-3 py-2 lg:top-4">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: "for-you", label: "For You" },
                      { id: "hot-takes", label: "Hot Takes" },
                      { id: "live", label: "Live Markets" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFeedFilter(f.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        feedFilter === f.id
                          ? "bg-[var(--ink)] text-[var(--bg)]"
                          : "text-[var(--muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Inline 1-Click Token, Stake & Live Refresh Flywheel */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      playRefreshSound();
                      setRefreshing(true);
                      await loadFeed();
                      setTimeout(() => setRefreshing(false), 450);
                      showToast("Odds Refreshed", "Synced latest live prices & scores", "accent");
                    }}
                    className="gloss-surface inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--ink-2)] hover:text-[var(--accent)]"
                    title="Refresh live odds"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshing ? "animate-spin text-[var(--accent)]" : ""}`} />
                    <span className="hidden sm:inline">Live</span>
                  </button>
                  <button
                    onClick={() => {
                      playClickSound();
                      setPayToken(payToken === "USDC" ? "SOL" : "USDC");
                    }}
                    className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                    title="Switch payment token"
                  >
                    {payToken === "USDC" ? <UsdcIcon size={15} /> : <SolIcon size={15} />}
                    {payToken}
                  </button>
                  <button
                    onClick={() =>
                      setDefaultStakeUsd(
                        defaultStakeUsd === 10
                          ? 25
                          : defaultStakeUsd === 25
                            ? 50
                            : defaultStakeUsd === 50
                              ? 100
                              : 10
                      )
                    }
                    className="gloss-surface inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--accent)] tabular-nums"
                    title="Cycle 1-click stake"
                  >
                    <Zap className="h-3 w-3" />
                    {formatStakeChip(defaultStakeUsd)}
                  </button>
                </div>
              </div>

              {/* Sport Quick-Filter Strip (Football · NBA · F1 · Tennis · UFC) */}
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: "all", label: "All Sports" },
                    { id: "football", label: "Football" },
                    { id: "basketball", label: "NBA" },
                    { id: "motorsport", label: "Formula 1" },
                    { id: "tennis", label: "ATP Tennis" },
                    { id: "esports", label: "UFC / Combat" },
                  ] as const
                ).map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSportFilter(sp.id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      sportFilter === sp.id
                        ? "bg-[var(--accent)] text-white shadow-xs"
                        : "bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>

              {/* Spectacular Live Match-Day Spotlight Banner (Top of Feed) */}
              {feed?.markets?.[0] && (() => {
                const heroMk = feed.markets[0];
                const heroMt = heroMk.matchId ? matchMap.get(heroMk.matchId) : feed.matches[0];
                const heroYes = Math.round(heroMk.yesPrice * 100);
                const heroNo = Math.round(heroMk.noPrice * 100);
                return (
                  <div className="squircle-lg relative overflow-hidden bg-[#070B14] text-white shadow-xl">
                    <img
                      src="/sports/football.jpg"
                      alt="Live Match Spotlight"
                      className="absolute inset-0 h-full w-full object-cover opacity-45"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#050810]/95 via-[#070C18]/80 to-[#050810]/70" />
                    <div className="relative z-10 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-rose-300 tabular-nums">
                          <span className="live-dot h-1.5 w-1.5 rounded-full bg-rose-400" />
                          LIVE SPOTLIGHT · {heroMt?.clock || "67'"}
                        </span>
                        <Link
                          href={`/app/market/${encodeURIComponent(heroMk.id)}`}
                          className="inline-flex items-center gap-1 text-blue-300 hover:text-white"
                        >
                          Full Market <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <ClubBadge
                          code={heroMt?.home.abbr || "ARS"}
                          name={heroMt?.home.shortName || "Arsenal"}
                          sport={heroMt?.sport || "football"}
                          size={18}
                          className="[&_span]:text-white"
                        />
                        <span className="rounded-xl bg-white/10 px-3 py-1 text-lg font-extrabold tabular-nums backdrop-blur-md">
                          {heroMt?.home.score !== null && heroMt?.home.score !== undefined
                            ? `${heroMt.home.score} – ${heroMt.away.score}`
                            : "2 – 1"}
                        </span>
                        <ClubBadge
                          code={heroMt?.away.abbr || "FCB"}
                          name={heroMt?.away.shortName || "Bayern Munich"}
                          sport={heroMt?.sport || "football"}
                          size={18}
                          className="[&_span]:text-white"
                        />
                      </div>

                      <div className="mt-2.5 text-sm font-extrabold tracking-[-0.015em] text-white sm:text-base">
                        {heroMk.question}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => executeOneClickOrder(heroMk, "yes")}
                          className="squircle-sm flex items-center justify-between bg-emerald-500/20 px-3.5 py-2.5 text-xs font-extrabold text-emerald-300 ring-1 ring-emerald-400/30 backdrop-blur-md transition hover:bg-emerald-500 hover:text-white tabular-nums sm:text-sm"
                        >
                          <span>⚡ YES · {formatStakeChip(defaultStakeUsd)}</span>
                          <span>{heroYes}¢</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => executeOneClickOrder(heroMk, "no")}
                          className="squircle-sm flex items-center justify-between bg-rose-500/20 px-3.5 py-2.5 text-xs font-extrabold text-rose-300 ring-1 ring-rose-400/30 backdrop-blur-md transition hover:bg-rose-500 hover:text-white tabular-nums sm:text-sm"
                        >
                          <span>⚡ NO · {formatStakeChip(defaultStakeUsd)}</span>
                          <span>{heroNo}¢</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Visual Live Seasons Banner Strip (Top 5 Sports — Click to Browse Past & Upcoming!) */}
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {LIVE_SEASONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSeason(s)}
                    className="squircle-md relative min-w-[170px] shrink-0 overflow-hidden p-3.5 text-left text-white shadow-sm transition hover:-translate-y-0.5"
                    style={{
                      background: `linear-gradient(135deg, ${s.accentFrom} 0%, ${s.accentTo} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                        {s.sportLabel}
                      </span>
                      <SportIllustration sport={s.sport} size={24} className="text-white/40" />
                    </div>
                    <div className="mt-2 truncate text-xs font-extrabold">{s.title}</div>
                    <div className="mt-0.5 text-[10px] text-white/75 tabular-nums">
                      {s.status} · {s.volumeLabel}
                    </div>
                  </button>
                ))}
              </div>

              {/* Global Search + Clickable Player & Club Tag Bar */}
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs">
                <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
                  <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search players, clubs, fixtures, or #tags (e.g. Saka, Arsenal, Tatum)..."
                    className="w-full bg-transparent text-xs font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setSearchQuery("");
                      }}
                      className="rounded-md bg-[var(--surface)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--muted)] hover:text-[var(--ink)]"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {["Saka", "Arsenal", "Tatum", "Hamilton", "Alcaraz", "Topuria"].map((tag) => {
                    const active = searchQuery.toLowerCase() === tag.toLowerCase();
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setSearchQuery(active ? "" : tag);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                          active
                            ? "border-[#4F7DF3] bg-[#4F7DF3] text-white"
                            : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)] hover:border-[#4F7DF3]"
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                  {searchQuery && (
                    <span className="ml-auto text-[11px] font-bold text-[var(--accent)] tabular-nums">
                      {filteredPosts.length} match{filteredPosts.length === 1 ? "" : "es"}
                    </span>
                  )}
                </div>
              </div>

              {/* X-Style Post Composer */}
              <form onSubmit={handlePublishPost} className="gloss-card squircle-lg p-4">
                <div className="flex gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-bold text-white">
                    {user ? user.avatarInitials : "AR"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <textarea
                      rows={2}
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      maxLength={500}
                      placeholder="Drop a match take... tag #Saka, #Arsenal or attach a live market."
                      className="w-full resize-none bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                    />
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {["#Saka", "#Arsenal", "#Tatum", "#Hamilton", "#Alcaraz"].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setPostBody((b) => (b.includes(chip) ? b : `${b.trim()} ${chip} `.trimStart()));
                          }}
                          className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                      <select
                        value={taggedMarketId}
                        onChange={(e) => setTaggedMarketId(e.target.value)}
                        className="squircle-sm max-w-[230px] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-2)] outline-none"
                      >
                        <option value="">Attach live market (optional)</option>
                        {(feed?.markets ?? []).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.question.slice(0, 44)} ({Math.round(m.yesPrice * 100)}¢)
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={posting || !postBody.trim()}
                        className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-45"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Post
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {/* Flat, Compact X-Style Social Feed Stream (Zero Excessive Nesting!) */}
              <div className="gloss-card squircle-lg divide-y divide-[var(--border)] overflow-hidden">
                {filteredPosts.map((post) => {
                  const isHotTakeWithoutMarket = post.taggedMarketIds.length === 0;
                  const liked = Boolean(likedIds[post.id]);
                  const postAvatarId =
                    post.authorHandle === "xg_oracle"
                      ? "av-1"
                      : post.authorHandle === "touchline"
                        ? "av-2"
                        : post.authorHandle === "courtside_maya"
                          ? "av-3"
                          : post.authorHandle === "grid_intel"
                            ? "av-4"
                            : "av-5";

                  return (
                    <article key={post.id} className="p-3.5 transition hover:bg-[var(--surface-2)]/30 sm:p-5">
                      {/* Compact Author Header with HD 3D Avatar */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Link href={`/u/${encodeURIComponent(post.authorHandle)}`}>
                            <PackAvatar packId={postAvatarId} size={38} />
                          </Link>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-[var(--ink)] sm:text-sm">
                              <Link
                                href={`/u/${encodeURIComponent(post.authorHandle)}`}
                                className="truncate hover:text-[var(--accent)]"
                              >
                                {post.authorName}
                              </Link>
                              <Link
                                href={`/u/${encodeURIComponent(post.authorHandle)}`}
                                className="truncate font-medium text-[var(--muted)]"
                              >
                                @{post.authorHandle}
                              </Link>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--muted)]">
                              <button
                                type="button"
                                onClick={() => {
                                  playClickSound();
                                  setFollowedHandles((prev) => ({
                                    ...prev,
                                    [post.authorHandle]: !prev[post.authorHandle],
                                  }));
                                }}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                  followedHandles[post.authorHandle]
                                    ? "bg-[var(--surface-2)] text-[var(--ink-2)]"
                                    : "bg-[var(--accent-soft)] text-[var(--accent)]"
                                }`}
                              >
                                {followedHandles[post.authorHandle] ? "Following" : "+ Follow"}
                              </button>
                              {post.authorHandle !== (user?.handle || DEMO_HANDLE) && (
                                <button
                                  type="button"
                                  onClick={() => setCopyLeader(post.authorHandle)}
                                  aria-label={`Copy @${post.authorHandle}'s picks`}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
                                >
                                  <Copy className="h-2.5 w-2.5" />
                                  Copy picks
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {post.positionBadge && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-[10px] font-extrabold text-[var(--yes)] tabular-nums sm:text-[11px]">
                            {post.positionBadge.outcome.toUpperCase()} @{" "}
                            {Math.round(post.positionBadge.entryPrice * 100)}¢
                          </span>
                        )}
                      </div>

                      {/* Post Body — Tighter Mobile Typography */}
                      <Link
                        href={`/app/post/${encodeURIComponent(post.id)}`}
                        className="mt-2.5 block text-[14px] leading-snug text-[var(--ink)] transition hover:text-[var(--accent)] sm:text-[15px]"
                      >
                        {post.body}
                      </Link>

                      {/* Hot Take -> Turn into a Market Suggestion! */}
                      {isHotTakeWithoutMarket && (
                        <div className="gloss-surface squircle-md mt-3.5 flex flex-wrap items-center justify-between gap-3 p-3.5">
                          <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 shrink-0 text-[var(--gold)]" />
                            <div>
                              <div className="text-xs font-bold text-[var(--ink)]">
                                Hot take without a market yet
                              </div>
                              <div className="text-[11px] text-[var(--muted)]">
                                Launch it so fans can bet — creator earns 0.1% of volume
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => turnTakeIntoMarket(post)}
                            className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
                          >
                            <Flame className="h-3.5 w-3.5" />
                            Turn into Market
                          </button>
                        </div>
                      )}

                      {/* Embedded Interactive Market Cards */}
                      {post.taggedMarketIds.length > 0 && (
                        <div className="mt-3.5 space-y-2.5">
                          {post.taggedMarketIds.map((mid) => {
                            const mk = marketMap.get(mid);
                            if (!mk) return null;
                            const mt = mk.matchId ? matchMap.get(mk.matchId) : undefined;
                            const yesPct = Math.round(mk.yesPrice * 100);
                            const noPct = Math.round(mk.noPrice * 100);
                            const isPool = mk.status === "commit_vault";
                            const sig = computeOutcomeSignal(mk);

                            return (
                              <div
                                key={mid}
                                className="gloss-surface squircle-md p-3.5 sm:p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2">
                                    {mt?.status === "live" ? (
                                      <button
                                        onClick={() => setSelectedMatch(mt)}
                                        className="inline-flex items-center gap-1 rounded-full bg-[var(--no-soft)] px-2 py-0.5 font-bold text-[var(--live)] tabular-nums"
                                      >
                                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
                                        LIVE {mt.clock}
                                      </button>
                                    ) : (
                                      <span className="font-semibold text-[var(--muted)]">
                                        {mk.league}
                                      </span>
                                    )}
                                    {mt && (
                                      <button
                                        onClick={() => setSelectedMatch(mt)}
                                        className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)] tabular-nums hover:underline"
                                      >
                                        <ClubBadge code={mt.home.abbr} name={mt.home.shortName || mt.home.name} sport={mt.sport} size={20} />
                                        <span>{formatMatchScoreBadge(mt)}</span>
                                        <ClubBadge code={mt.away.abbr} name={mt.away.shortName || mt.away.name} sport={mt.sport} size={20} />
                                      </button>
                                    )}
                                  </div>
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                                    {mk.venue === "world" ? (
                                      <>
                                        <WorldIcon size={12} className="text-[var(--yes)]" />
                                        World
                                      </>
                                    ) : (
                                      <>
                                        <Flame className="h-3 w-3 text-[var(--gold)]" />
                                        Creator Market
                                      </>
                                    )}
                                  </span>
                                </div>

                                <div className="mt-2 flex items-start justify-between gap-2">
                                  <Link
                                    href={`/app/market/${encodeURIComponent(mk.id)}`}
                                    className="text-left text-[16px] leading-snug font-extrabold tracking-[-0.015em] text-[var(--ink)] transition hover:text-[var(--accent)]"
                                  >
                                    {mk.question}
                                  </Link>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedMarketDetail(mk)}
                                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-2)] shadow-xs hover:text-[var(--accent)]"
                                      title="Quick chart preview"
                                    >
                                      <BarChart3 className="h-3 w-3" />
                                      Quick
                                    </button>
                                    <Link
                                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                                      className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-white"
                                    >
                                      Market
                                      <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                  </div>
                                </div>

                                {/* Visual Crowd Probability Split Bar + Mini Live Sparkline */}
                                <div className="mt-3 flex items-center gap-3">
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                                      <span className="text-[var(--yes)]">
                                        YES {yesPct}%{" "}
                                        <span className="opacity-75">
                                          ({mk.priceChange24h >= 0 ? "+" : ""}
                                          {Math.round(mk.priceChange24h * 100)}¢)
                                        </span>
                                      </span>
                                      <span className="text-[var(--no)]">NO {noPct}%</span>
                                    </div>
                                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--no-soft)]">
                                      <div
                                        className="h-full rounded-l-full bg-[var(--yes)] transition-all duration-500"
                                        style={{ width: `${yesPct}%` }}
                                      />
                                    </div>
                                  </div>
                                  {mk.sparkline.length > 2 && (() => {
                                    const pts = mk.sparkline;
                                    const minS = Math.min(...pts);
                                    const maxS = Math.max(...pts);
                                    const rng = Math.max(0.05, maxS - minS);
                                    const d = pts
                                      .map((v, i) => {
                                        const px = (i / (pts.length - 1)) * 64;
                                        const py = 20 - ((v - minS) / rng) * 16;
                                        return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
                                      })
                                      .join(" ");
                                    return (
                                      <svg width="64" height="24" viewBox="0 0 64 24" className="shrink-0 overflow-visible">
                                        <path
                                          d={d}
                                          fill="none"
                                          stroke={mk.priceChange24h >= 0 ? "var(--yes)" : "var(--no)"}
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    );
                                  })()}
                                </div>

                                {/* 1-Click Order Buttons with Subtle USD Payout Value */}
                                {isPool ? (
                                  <div className="mt-3 grid grid-cols-3 gap-2">
                                    <button
                                      onClick={() => handleCommitVault(mk, "yes", defaultStakeUsd)}
                                      className="gloss-pill-yes squircle-sm py-2 text-xs font-bold tabular-nums"
                                    >
                                      Back YES {formatStakeChip(defaultStakeUsd)}
                                    </button>
                                    <button
                                      onClick={() => handleCommitVault(mk, "no", defaultStakeUsd)}
                                      className="gloss-pill-no squircle-sm py-2 text-xs font-bold tabular-nums"
                                    >
                                      Back NO {formatStakeChip(defaultStakeUsd)}
                                    </button>
                                    <button
                                      onClick={() => handleCommitVault(mk, "yes", 0, true)}
                                      className="gloss-cta squircle-sm py-2 text-xs font-bold"
                                    >
                                      Open Live
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                                    <button
                                      onClick={() => executeOneClickOrder(mk, "yes")}
                                      className="gloss-pill-yes squircle-sm flex items-center justify-between px-3.5 py-3 text-sm font-extrabold tabular-nums"
                                    >
                                      <span className="flex flex-col items-start leading-tight">
                                        <span className="inline-flex items-center gap-1">
                                          <Zap className="h-3.5 w-3.5" />
                                          YES · {formatStakeChip(defaultStakeUsd)}
                                        </span>
                                        <span className="text-[10px] font-semibold opacity-75">
                                          Pays ${(defaultStakeUsd / Math.max(0.05, mk.yesPrice)).toFixed(0)}
                                        </span>
                                      </span>
                                      <span className="text-base">{yesPct}¢</span>
                                    </button>
                                    <button
                                      onClick={() => executeOneClickOrder(mk, "no")}
                                      className="gloss-pill-no squircle-sm flex items-center justify-between px-3.5 py-3 text-sm font-extrabold tabular-nums"
                                    >
                                      <span className="flex flex-col items-start leading-tight">
                                        <span className="inline-flex items-center gap-1">
                                          <Zap className="h-3.5 w-3.5" />
                                          NO · {formatStakeChip(defaultStakeUsd)}
                                        </span>
                                        <span className="text-[10px] font-semibold opacity-75">
                                          Pays ${(defaultStakeUsd / Math.max(0.05, mk.noPrice)).toFixed(0)}
                                        </span>
                                      </span>
                                      <span className="text-base">{noPct}¢</span>
                                    </button>
                                  </div>
                                )}

                                <div className="mt-2.5 flex items-center justify-between gap-2 whitespace-nowrap text-[11px] font-medium text-[var(--muted)] tabular-nums">
                                  <span className="truncate rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]">
                                    Model {Math.round(sig.modelYesProb * 100)}% (+{sig.edgePct}%)
                                  </span>
                                  <span className="shrink-0">Vol ${(mk.volume24h / 1000).toFixed(1)}k</span>
                                  {mk.creatorFeeBps > 0 && (
                                    <span className="hidden shrink-0 font-semibold text-[var(--gold)] sm:inline">
                                      @{mk.creatorHandle} · 0.1%
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Chatty Social Accent — Live Inline Reply Preview */}
                      <Link
                        href={`/app/post/${encodeURIComponent(post.id)}`}
                        className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-2)]/70 px-3 py-2 text-xs transition hover:bg-[var(--surface-2)]"
                      >
                        <span className="truncate text-[var(--ink-2)]">
                          <span className="font-bold text-[var(--ink)]">@xg_oracle:</span>{" "}
                          &ldquo;Still clean value under 65¢ — backing this live.&rdquo;
                        </span>
                        <span className="shrink-0 font-bold text-[var(--accent)]">
                          {post.replies} replies →
                        </span>
                      </Link>

                      {/* Compact X-Style Engagement & Tip Action Bar (D1-Persisted Reactions!) */}
                      <div className="mt-3 flex items-center justify-between pt-2 text-xs font-semibold text-[var(--muted)]">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            const nextLiked = !liked;
                            setLikedIds((prev) => ({ ...prev, [post.id]: nextLiked }));
                            fetch("/api/posts", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                postId: post.id,
                                action: nextLiked ? "like" : "unlike",
                              }),
                            }).catch(() => {});
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition hover:bg-[var(--surface-2)] ${
                            liked ? "text-[var(--no)]" : ""
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
                          <span className="tabular-nums">{post.likes + (liked ? 1 : 0)}</span>
                        </button>

                        <Link
                          href={`/app/post/${encodeURIComponent(post.id)}`}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span className="tabular-nums">{post.replies}</span>
                        </Link>

                        {/* Repost / Retweet */}
                        <button
                          type="button"
                          onClick={() => {
                            const next = !repostedIds[post.id];
                            setRepostedIds((prev) => ({ ...prev, [post.id]: next }));
                            if (next) showToast("Reposted", `Shared @${post.authorHandle}'s take`, "accent");
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition hover:bg-[var(--surface-2)] ${
                            repostedIds[post.id] ? "text-[var(--yes)]" : ""
                          }`}
                        >
                          <Repeat2 className="h-4 w-4" />
                          <span className="tabular-nums">
                            {Math.max(4, Math.round(post.likes / 6)) + (repostedIds[post.id] ? 1 : 0)}
                          </span>
                        </button>

                        {/* Tip Button + Live USD Tipped & Post Earnings Pill + Popover */}
                        {(() => {
                          const baseTipUsd = Math.max(12, Math.round(post.likes * 0.65));
                          const totalTippedUsd = baseTipUsd + (postTipBoostUsd[post.id] ?? 0);
                          const marketCreatorUsd = post.taggedMarketIds.reduce((s, mid) => {
                            const mk = marketMap.get(mid);
                            return s + (mk ? mk.volume24h * 0.001 : 0);
                          }, 0);
                          const postEarnUsd = Number(
                            (totalTippedUsd * 0.99 + marketCreatorUsd).toFixed(2)
                          );
                          return (
                            <div className="relative flex items-center gap-1.5">
                              <span
                                className="hidden items-center gap-1 rounded-lg bg-[#E6F7EF] px-2 py-1 text-[11px] font-extrabold text-[#008A4F] tabular-nums sm:inline-flex dark:bg-[#0E2A22] dark:text-[#10D87E]"
                                title="Net post earnings (99% tips + 0.1% creator market volume)"
                              >
                                +${postEarnUsd.toFixed(0)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setTipOpenPostId(tipOpenPostId === post.id ? null : post.id)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF4DE] px-2.5 py-1 text-[11px] font-extrabold text-[#B76E00] tabular-nums transition hover:brightness-95 dark:bg-[#2A200D] dark:text-[#F5B23B]"
                                title="Tip author · 1% cumulative daily tip fee · Earn USDC rebates"
                              >
                                <Coins className="h-3.5 w-3.5" />
                                <span>${totalTippedUsd.toFixed(0)}</span>
                              </button>

                              {tipOpenPostId === post.id && (
                                <div className="absolute right-0 bottom-10 z-20 w-60 rounded-2xl border border-[#E4E7EC] bg-white p-3 shadow-xl dark:border-[#232A3E] dark:bg-[#11141E]">
                                  <div className="flex items-center justify-between text-[11px] font-extrabold text-[#0C1220] dark:text-white">
                                    <span>Tip @{post.authorHandle}</span>
                                    <span className="text-[#6C778C] dark:text-[#7E879E]">{payToken}</span>
                                  </div>
                                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                                    {[1, 5, 10, 25].map((amt) => (
                                      <button
                                        key={amt}
                                        type="button"
                                        onClick={() => sendTip(post.authorHandle, amt, post.id)}
                                        className="rounded-lg border border-[#E4E7EC] bg-[#F3F5FA] py-1.5 text-xs font-extrabold text-[#0C1220] tabular-nums transition hover:border-[#F5B23B] hover:bg-[#FFF4DE] dark:border-[#232A3E] dark:bg-[#1A2032] dark:text-white dark:hover:bg-[#2A200D] dark:hover:text-[#F5B23B]"
                                      >
                                        ${amt}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="mt-2 text-[10px] font-semibold leading-snug text-[#6C778C] dark:text-[#7E879E]">
                                    99% to creator · 1% cumulative daily tip fee · 15% fee rebate back in USDC
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(window.location.href);
                            showToast("Link copied", "Ready to share on X", "accent");
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : tab === "leaderboard" ? (
            <LeaderboardView />
          ) : tab === "matches" ? (
            <div className="space-y-4">
              {/* Live Matches Sport Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-extrabold tracking-[-0.02em] text-[var(--ink)] sm:text-2xl">
                  Live &amp; Match-Day Board
                </h1>
                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "football", label: "Football" },
                      { id: "basketball", label: "NBA" },
                      { id: "motorsport", label: "F1" },
                      { id: "tennis", label: "Tennis" },
                      { id: "esports", label: "UFC" },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setSportFilter(sp.id);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                        sportFilter === sp.id
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--surface)] text-[var(--ink-2)]"
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grouped Live Now / Upcoming (72h) / Recent Results (72h) */}
              {(
                [
                  { key: "live", label: "Live Now" },
                  { key: "upcoming", label: "Upcoming · Next 72h" },
                  { key: "final", label: "Recent Summaries · Past 72h" },
                ] as const
              ).map((group) => {
                const items = (feed?.matches ?? []).filter(
                  (m) =>
                    m.status === group.key &&
                    (sportFilter === "all" || m.sport === sportFilter)
                );
                if (items.length === 0) return null;

                return (
                  <div key={group.key} className="space-y-2.5">
                    <div className="flex items-center gap-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                      {group.key === "live" && (
                        <span className="live-dot h-2 w-2 rounded-full bg-[var(--live)]" />
                      )}
                      <span>
                        {group.label} ({items.length})
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {items.map((m) => {
                        const linkedMarket =
                          (feed?.markets ?? []).find((mk) => mk.matchId === m.id) ??
                          feed?.markets?.[0];
                        const isFootball = m.sport === "football";
                        const homePct = linkedMarket ? Math.round(linkedMarket.yesPrice * 100) : 54;
                        const drawPct = isFootball
                          ? Math.max(14, Math.min(30, Math.round((100 - Math.abs(homePct - 50) * 1.4) * 0.28)))
                          : 0;
                        const awayPct = Math.max(5, 100 - homePct - drawPct);

                        return (
                          <div
                            key={m.id}
                            className="gloss-card squircle-lg p-4 transition hover:-translate-y-[1px]"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-bold">
                              <span className="truncate text-[var(--muted)]">{m.league}</span>
                              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                                <span
                                  className={
                                    m.status === "live"
                                      ? "inline-flex items-center gap-1 rounded-full bg-[var(--no-soft)] px-2 py-0.5 text-[var(--live)] tabular-nums"
                                      : "text-[var(--muted)]"
                                  }
                                >
                                  {m.status === "live" ? m.clock : m.clock.slice(0, 18)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedMatch(m)}
                                  className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                                >
                                  Stats
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 flex items-center justify-between gap-2">
                              <ClubBadge
                                code={m.home.abbr}
                                name={m.home.shortName || m.home.name}
                                sport={m.sport}
                                size={18}
                              />
                              <span className="shrink-0 whitespace-nowrap rounded-xl bg-[var(--surface-2)] px-3 py-1 text-sm font-extrabold text-[var(--ink)] tabular-nums sm:text-base">
                                {formatMatchScoreBadge(m)}
                              </span>
                              <ClubBadge
                                code={m.away.abbr}
                                name={m.away.shortName || m.away.name}
                                sport={m.sport}
                                size={18}
                              />
                            </div>

                            {/* Recent Summary Headline if Final */}
                            {m.status === "final" && m.events[0] && (
                              <p className="mt-2.5 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs font-medium text-[var(--ink-2)]">
                                {m.events[0].headline}
                              </p>
                            )}

                            {/* 1X2 Football or 2-Way Winner Instant Odds Strip */}
                            {linkedMarket && m.status !== "final" && (
                              <div className={`mt-3 grid gap-2 ${isFootball ? "grid-cols-3" : "grid-cols-2"}`}>
                                <button
                                  type="button"
                                  onClick={() => executeOneClickOrder(linkedMarket, "yes")}
                                  className="gloss-pill-yes squircle-sm flex items-center justify-between px-3 py-2 text-xs font-extrabold tabular-nums"
                                >
                                  <span className="truncate">{m.home.abbr}</span>
                                  <span>{homePct}¢</span>
                                </button>
                                {isFootball && (
                                  <button
                                    type="button"
                                    onClick={() => executeOneClickOrder(linkedMarket, "no")}
                                    className="gloss-surface squircle-sm flex items-center justify-between px-3 py-2 text-xs font-extrabold text-[var(--ink)] tabular-nums hover:bg-[var(--surface-3)]"
                                  >
                                    <span>Draw</span>
                                    <span>{drawPct}¢</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => executeOneClickOrder(linkedMarket, "no")}
                                  className="gloss-pill-no squircle-sm flex items-center justify-between px-3 py-2 text-xs font-extrabold tabular-nums"
                                >
                                  <span className="truncate">{m.away.abbr}</span>
                                  <span>{awayPct}¢</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : tab === "create" ? (
            <CreateMarketFlow
              initialQuestion={createQuestion}
              initialRule={createRule}
              creatorHandle={user?.handle || "alex_sports"}
              submitting={creatingMarket}
              onPublish={async (payload) => {
                setCreatingMarket(true);
                try {
                  const res = await fetch("/api/forge", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...payload,
                      sport: payload.league.toLowerCase().includes("nba")
                        ? "basketball"
                        : payload.league.toLowerCase().includes("tennis")
                          ? "tennis"
                          : payload.league.toLowerCase().includes("formula")
                            ? "motorsport"
                            : "football",
                      creatorHandle: user?.handle || "alex_sports",
                      isDynamic: true,
                      commitDurationHours: 2,
                    }),
                  });
                  const created = await res.json();
                  if (!res.ok) throw new Error(created.error || "Could not create market");
                  await fetch("/api/posts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      authorHandle: user?.handle || "alex_sports",
                      authorName: user?.displayName || "Alex Rivera",
                      body: `Just launched a live market: "${created.question}" — back YES or NO in 1 click.`,
                      taggedMarketIds: [created.id],
                    }),
                  });
                  showToast("Market is Live!", "Posted to the feed · You earn 0.1% on every trade", "yes");
                  await loadFeed();
                  setTab("feed");
                } finally {
                  setCreatingMarket(false);
                }
              }}
            />
          ) : tab === "portfolio" ? (
            <div className="space-y-4">
              {/* Top Portfolio Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-[#0C1220] dark:text-white">
                    Portfolio
                  </h1>
                  <p className="text-xs font-medium text-[#6C778C] dark:text-[#7E879E]">
                    Live equity curve, USDC cash, daily fee rebates &amp; open positions.
                  </p>
                </div>
                <Link
                  href="/app/profile"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#F3F5FA] dark:border-[#232A3E] dark:bg-[#11141E] dark:text-white dark:hover:bg-[#1A2032]"
                >
                  Full Profile &amp; PnL Card
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <CopyingPanel followerHandle={user?.handle || DEMO_HANDLE} refreshKey={copyRefresh} />

              {/* 1. Interactive fomo.family-style Equity & PnL Curve */}
              <EquityCurveChart
                currentValueUsd={Number(
                  (
                    userBalanceUsd +
                    (feed?.positions ?? []).reduce((s, p) => s + p.marketValueUsd, 0)
                  ).toFixed(2)
                )}
                subtitle="24h portfolio PnL"
              />

              {/* 2. Solid Total Cash & Daily Rebates Card */}
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#F3F5FA] text-base font-extrabold text-[#0C1220] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white">
                      $
                    </div>
                    <div className="tabular-nums">
                      <div className="text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                        Total cash
                      </div>
                      <div className="text-xl font-extrabold text-[#0C1220] dark:text-white">
                        ${userBalanceUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        showToast("Withdraw", "Connect wallet to withdraw USDC to Solana", "accent");
                      }}
                      className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-4 py-2 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#1A2032] dark:text-white dark:hover:bg-[#232B42]"
                    >
                      Withdraw
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playFillSound();
                        setUserBalanceUsd((v) => Number((v + 100).toFixed(2)));
                        showToast("Deposited $100.00", "Added to your SPARTA USDC balance", "yes");
                      }}
                      className="rounded-xl bg-[#4F7DF3] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                    >
                      Deposit
                    </button>
                  </div>
                </div>

                {/* Daily Rebates + 1% Cumulative Daily Tip Fee Bar */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3F5FA] px-3.5 py-2.5 dark:bg-[#0B0D14]">
                  <div className="tabular-nums">
                    <div className="text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                      Daily Fee Rebates · 15% Tier (1% cumulative daily tip fee)
                    </div>
                    <div className="mt-0.5 text-sm font-extrabold text-[#00B86B] dark:text-[#10D87E]">
                      +${claimableRebateUsd.toFixed(2)} USDC claimable
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={claimableRebateUsd <= 0}
                    onClick={() => {
                      if (claimableRebateUsd <= 0) return;
                      playTipSound();
                      const amt = claimableRebateUsd;
                      setUserBalanceUsd((v) => Number((v + amt).toFixed(2)));
                      setClaimableRebateUsd(0);
                      showToast("Rebate Claimed", `+$${amt.toFixed(2)} USDC added to cash balance`, "yes");
                    }}
                    className="rounded-lg bg-[#10D87E] px-3.5 py-1.5 text-xs font-extrabold text-[#06150E] transition hover:brightness-110 disabled:opacity-40"
                  >
                    {claimableRebateUsd > 0 ? "Claim Rebate" : "Claimed ✓"}
                  </button>
                </div>
              </div>

              {/* 3. Solid Your Positions Table Card */}
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E4E7EC] dark:border-[#1E2332]">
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
                          setPortfolioStatusTab(st);
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-extrabold capitalize transition ${
                          portfolioStatusTab === st
                            ? "bg-[#0C1220] text-white dark:bg-[#232A3E] dark:text-white"
                            : "text-[#6C778C] dark:text-[#7E879E]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {portfolioStatusTab === "open" ? (
                  feed && feed.positions.length > 0 ? (
                    <div className="divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
                      {feed.positions.map((p) => (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/app/market/${encodeURIComponent(p.marketId)}`}
                              className="text-sm font-extrabold text-[#0C1220] hover:text-[#4F7DF3] dark:text-white"
                            >
                              {p.marketQuestion}
                            </Link>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
                              <span
                                className={
                                  p.outcome === "yes"
                                    ? "text-[#00B86B] dark:text-[#10D87E]"
                                    : "text-[#F04438] dark:text-[#FF5A52]"
                                }
                              >
                                {p.outcome.toUpperCase()} · {p.shares.toFixed(1)} shares
                              </span>
                              <span className="text-[#6C778C] dark:text-[#7E879E]">
                                Entry {(p.avgEntryPrice * 100).toFixed(0)}¢ → Now {(p.currentPrice * 100).toFixed(0)}¢
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right tabular-nums">
                              <div className="text-base font-extrabold text-[#0C1220] dark:text-white">
                                ${p.marketValueUsd.toFixed(2)}
                              </div>
                              <div
                                className={`text-xs font-extrabold ${
                                  p.unrealizedPnlUsd >= 0
                                    ? "text-[#00B86B] dark:text-[#10D87E]"
                                    : "text-[#F04438] dark:text-[#FF5A52]"
                                }`}
                              >
                                {p.unrealizedPnlUsd >= 0 ? "+" : "-"}${Math.abs(p.unrealizedPnlUsd).toFixed(2)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCashOutPosition(p)}
                              className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3.5 py-2 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#10D87E] hover:text-[#06150E] dark:border-[#232A3E] dark:bg-[#1A2032] dark:text-white dark:hover:bg-[#10D87E] dark:hover:text-[#06150E]"
                            >
                              Cash Out
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-10 text-center">
                      <Zap className="mx-auto h-7 w-7 text-[#4F7DF3]" />
                      <p className="mt-2 text-sm font-extrabold text-[#0C1220] dark:text-white">
                        No open positions yet
                      </p>
                      <p className="mt-1 text-xs text-[#6C778C] dark:text-[#7E879E]">
                        Tap YES or NO on any post in the feed for an instant 1-click fill.
                      </p>
                      <button
                        onClick={() => setTab("feed")}
                        className="mt-4 rounded-xl bg-[#4F7DF3] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                      >
                        Go to Feed
                      </button>
                    </div>
                  )
                ) : (
                  <div className="divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
                    <div className="flex items-center justify-between gap-3 py-3.5">
                      <div>
                        <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">
                          Real Madrid Over 1.5 Team Goals
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-[#00B86B] dark:text-[#10D87E] tabular-nums">
                          YES · Settled at 100¢ · 210 shares
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">$210.00</div>
                        <div className="text-xs font-extrabold text-[#00B86B] dark:text-[#10D87E]">+$79.80</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : tab === "rewards" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF4DE] px-2.5 py-1 text-[11px] font-extrabold text-[#B76E00] dark:bg-[#2A200D] dark:text-[#F5B23B]">
                    <Award className="h-3.5 w-3.5" /> 0.1% Creator Markets
                  </span>
                  <h1 className="mt-3 text-xl font-extrabold text-[#0C1220] dark:text-white">
                    Earn 0.1% on every trade your markets bring.
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[#6C778C] dark:text-[#7E879E]">
                    Paid weekly in USDC straight to your wallet. No follower minimum required.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-extrabold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]">
                    <Coins className="h-3.5 w-3.5" /> 1% Daily Tip Fee &amp; Rebates
                  </span>
                  <h2 className="mt-3 text-xl font-extrabold text-[#0C1220] dark:text-white">
                    99% net tips + up to 25% daily USDC rebates.
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6C778C] dark:text-[#7E879E]">
                    SPARTA takes 1% of cumulative daily tips and pays daily fee rebates back to active traders &amp; tippers.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {(feed?.accruals ?? []).map((acc) => (
                  <div key={acc.id} className="gloss-card squircle-md flex items-center justify-between p-4">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)]">@{acc.creatorHandle}</div>
                      <div className="text-xs text-[var(--muted)]">{acc.marketQuestion}</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-base font-extrabold text-[var(--yes)]">
                        ${acc.accruedUsd.toFixed(2)} USDC
                      </div>
                      <div className="text-[11px] font-semibold text-[var(--muted)]">
                        ${acc.takerVolumeUsd.toLocaleString()} vol
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Settings & Parameters View */
            <div className="gloss-card squircle-lg space-y-6 p-6">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  Trading Settings &amp; Preferences
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Customize your 1-click order speed, default payment token, slippage limit, and appearance.
                </p>
              </div>

              {/* Payment Token */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Default Payment Token
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(["USDC", "SOL"] as PayToken[]).map((tok) => (
                    <button
                      key={tok}
                      onClick={() => setPayToken(tok)}
                      className={`squircle-sm flex items-center justify-center gap-2 border py-3 text-sm font-bold ${
                        payToken === tok
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
                      }`}
                    >
                      {tok === "USDC" ? <UsdcIcon size={20} /> : <SolIcon size={20} />}
                      {tok}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default 1-Click Stake */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Default 1-Click Order Amount
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {[5, 10, 25, 50, 100].map((amt) => (
                    <button
                      key={amt}
                      onClick={() => setDefaultStakeUsd(amt)}
                      className={`squircle-sm border py-2.5 text-xs font-bold tabular-nums ${
                        defaultStakeUsd === amt
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)]"
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Max Slippage */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Max Slippage Protection
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[0.5, 1.0, 2.0, 3.0].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSlippagePct(s)}
                      className={`squircle-sm border py-2 text-xs font-bold tabular-nums ${
                        slippagePct === s
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink-2)]"
                      }`}
                    >
                      {s.toFixed(1)}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">Instant 1-Click Orders</div>
                    <div className="text-xs text-[var(--muted)]">
                      Tap YES or NO in the feed to fill immediately
                    </div>
                  </div>
                  <button
                    onClick={() => setOneClickEnabled(!oneClickEnabled)}
                    className={`h-6 w-11 rounded-full transition ${
                      oneClickEnabled ? "bg-[var(--yes)]" : "bg-[var(--surface-3)]"
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition ${
                        oneClickEnabled ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">Live Goal Alerts</div>
                    <div className="text-xs text-[var(--muted)]">
                      Notify immediately when a followed match scores
                    </div>
                  </div>
                  <button
                    onClick={() => setLiveAlertsEnabled(!liveAlertsEnabled)}
                    className={`h-6 w-11 rounded-full transition ${
                      liveAlertsEnabled ? "bg-[var(--yes)]" : "bg-[var(--surface-3)]"
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition ${
                        liveAlertsEnabled ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">Appearance</div>
                    <div className="text-xs text-[var(--muted)]">
                      Switch between bright Light Mode and Dark Mode
                    </div>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-[var(--ink)]"
                  >
                    {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    {dark ? "Switch to Light" : "Switch to Dark"}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                  <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                    <XLogoIcon size={14} /> Connect X Account
                  </div>
                  <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--gold)]">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT RAIL — Sticky 1-Click Trade Bar, Live Scores & Partner Venues */}
        <aside className="sticky top-5 hidden max-h-[calc(100vh-2.5rem)] w-[296px] shrink-0 space-y-4 overflow-y-auto no-scrollbar xl:block">
          <div className="space-y-4">
            {/* 1-Click Quick Controls */}
            <div className="gloss-card squircle-md p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  1-Click Trade Bar
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--yes)]">
                  <Zap className="h-3 w-3" /> Instant
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {(["USDC", "SOL"] as PayToken[]).map((tok) => (
                  <button
                    key={tok}
                    onClick={() => setPayToken(tok)}
                    className={`squircle-sm flex items-center justify-center gap-1.5 py-2 text-xs font-bold transition ${
                      payToken === tok
                        ? "bg-[var(--accent-soft)] text-[var(--ink)] ring-1 ring-[var(--accent)]/40"
                        : "bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {tok === "USDC" ? <UsdcIcon size={16} /> : <SolIcon size={16} />}
                    {tok}
                  </button>
                ))}
              </div>

              <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                {[5, 10, 25, 50].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setDefaultStakeUsd(amt)}
                    className={`rounded-lg py-1.5 text-xs font-bold tabular-nums transition ${
                      defaultStakeUsd === amt
                        ? "bg-[var(--ink)] text-[var(--bg)]"
                        : "bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Scores Widget */}
            <div className="gloss-card squircle-md p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Live Scores
                </span>
                <button
                  onClick={() => setTab("matches")}
                  className="text-xs font-bold text-[var(--accent)] hover:underline"
                >
                  All
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(feed?.matches ?? []).slice(0, 4).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMatch(m)}
                    className="gloss-surface squircle-sm w-full p-2.5 text-left transition hover:bg-[var(--surface-3)]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="truncate text-[var(--muted)]">{m.league}</span>
                      <span className={m.status === "live" ? "text-[var(--live)]" : "text-[var(--muted)]"}>
                        {m.status === "live" ? `● ${m.clock}` : m.clock.slice(0, 10)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-xs font-bold text-[var(--ink)] tabular-nums">
                      <ClubBadge code={m.home.abbr} name={m.home.shortName || m.home.name} sport={m.sport} size={18} />
                      <span className="shrink-0">
                        {formatMatchScoreBadge(m)}
                      </span>
                      <ClubBadge code={m.away.abbr} name={m.away.shortName || m.away.name} sport={m.sport} size={18} />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Sports Venues */}
            <div className="gloss-card squircle-md p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--accent)]" />
                Sports Venues
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-[var(--ink)]">
                  <span className="inline-flex items-center gap-2">
                    <WorldIcon size={18} /> World.xyz
                  </span>
                  <span className="rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--yes)]">
                    LIVE
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <PolymarketIcon size={18} /> Polymarket
                  </span>
                  <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    Soon
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <KalshiIcon size={18} /> Kalshi
                  </span>
                  <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    Soon
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

      {copyLeader && (
        <CopySheet
          leaderHandle={copyLeader}
          followerHandle={user?.handle || DEMO_HANDLE}
          onClose={() => setCopyLeader(null)}
          onSaved={(summary) => {
            showToast(`Copying @${copyLeader}`, summary, "accent");
            setCopyLeader(null);
            setCopyRefresh((n) => n + 1);
          }}
        />
      )}

      {/* Instant Fill / Tip Toast */}
      {toast && (
        <div className="animate-fill-pop fixed bottom-20 right-4 z-50 max-w-sm lg:bottom-6">
          <div className="gloss-card squircle-md flex items-center gap-3 px-4 py-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                toast.tone === "yes"
                  ? "bg-[var(--yes-soft)] text-[var(--yes)]"
                  : toast.tone === "gold"
                    ? "bg-[var(--gold-soft)] text-[var(--gold)]"
                    : "bg-[var(--accent-soft)] text-[var(--accent)]"
              }`}
            >
              {toast.tone === "yes" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <Bell className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-sm font-bold text-[var(--ink)]">{toast.title}</div>
              <div className="text-xs text-[var(--muted)] tabular-nums">{toast.subtitle}</div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <MatchCentreDrawer
        match={selectedMatch}
        markets={feed?.markets ?? []}
        onClose={() => setSelectedMatch(null)}
        onTrade={executeOneClickOrder}
        onCommitVault={handleCommitVault}
      />

      <SeasonDrawer
        season={selectedSeason}
        markets={feed?.markets ?? []}
        defaultStakeLabel={formatStakeChip(defaultStakeUsd)}
        onClose={() => setSelectedSeason(null)}
        onOneClickBet={executeOneClickOrder}
      />

      <MarketDetailDrawer
        market={selectedMarketDetail}
        defaultStakeLabel={formatStakeChip(defaultStakeUsd)}
        onClose={() => setSelectedMarketDetail(null)}
        onOneClickBet={executeOneClickOrder}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        alerts={allAlerts}
        onClose={() => setNotificationsOpen(false)}
        onMarkAllRead={handleMarkAllRead}
        onSendTestAlert={() => {
          playFillSound();
          const testAlert: AlertItem = {
            id: `test_${Date.now()}`,
            type: "goal",
            title: "Live Match Goal · Test Push",
            body: "Bukayo Saka scored! Arsenal YES jumped +11¢ → 74¢",
            priority: "high",
            marketId: "mkt-world-ars-bay-ft",
            createdAt: new Date().toISOString(),
            read: false,
          };
          setLocalAlerts((prev) => [testAlert, ...prev]);
          showToast("Test Alert Delivered", "Live goal alert pushed to your notifications", "yes");
        }}
      />

      <OnboardingModal
        open={onboardingOpen}
        onClose={() => {
          setOnboardingOpen(false);
          try {
            localStorage.setItem("sparta_onboarding_dismissed", "1");
          } catch {
            // ignore
          }
        }}
        onComplete={(profile) => {
          setOnboardingProfile(profile);
          setOnboardingOpen(false);
          const cleanHandle = profile.handle || "sparta_trader";
          const signedInUser: AuthUser = {
            displayName: cleanHandle,
            handle: cleanHandle,
            authMethod: "google",
            walletAddress: "7xSP...9kR2",
            avatarInitials: cleanHandle.slice(0, 2).toUpperCase(),
          };
          setUser(signedInUser);
          setUserBalanceUsd((b) => Math.max(b, 1250));
          setLocalAlerts((prev) => [
            {
              id: `welcome_${Date.now()}`,
              type: "fill",
              title: `Welcome @${cleanHandle}!`,
              body: "$1,250 practice USDC + 15% daily fee rebates active.",
              priority: "normal",
              createdAt: new Date().toISOString(),
              read: false,
            },
            ...prev,
          ]);
          try {
            localStorage.setItem("sparta_onboarding_v1", JSON.stringify(profile));
            localStorage.setItem("sparta_privy_user_v2", JSON.stringify(signedInUser));
          } catch {
            // ignore
          }
          fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              handle: cleanHandle,
              displayName: cleanHandle,
              bio: `Trading ${profile.favoriteSports.join(", ")} live on SPARTA.`,
              favoriteSports: profile.favoriteSports,
            }),
          }).catch(() => {});
          playFillSound();
          showToast(
            `Welcome @${cleanHandle}`,
            `Full experience unlocked · $1,250 USDC ready for 1-click fills`,
            "yes"
          );
        }}
      />
    </div>
  );
}
