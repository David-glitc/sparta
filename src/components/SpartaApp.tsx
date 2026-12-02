"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  CheckCircle2,
  Coins,
  Compass,
  EyeOff,
  Flame,
  Heart,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radio,
  Repeat2,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  Trophy,
  UserPlus,
  Wallet,
  Zap,
} from "lucide-react";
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

type AppTab = "feed" | "matches" | "create" | "portfolio" | "rewards" | "settings";
type FeedFilter = "for-you" | "hot-takes" | "live";
type PayToken = "USDC" | "SOL";

interface FeedPayload {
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

export function SpartaApp({ initialTab = "feed" }: { initialTab?: AppTab }) {
  const [tab, setTab] = useState<AppTab>(initialTab);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("for-you");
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

  // Data
  const [feed, setFeed] = useState<FeedPayload | null>(null);
  const [loading, setLoading] = useState(true);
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
  const [selectedSeason, setSelectedSeason] = useState<SeasonBanner | null>(null);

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
    const list = feed?.posts ?? [];
    if (feedFilter === "hot-takes") return list.filter((p) => p.taggedMarketIds.length === 0);
    if (feedFilter === "live") return list.filter((p) => p.taggedMarketIds.length > 0);
    return list;
  }, [feed?.posts, feedFilter]);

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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");

      const displayAmount =
        payToken === "SOL"
          ? `${(defaultStakeUsd / SOL_PRICE_USD).toFixed(3)} SOL`
          : `$${defaultStakeUsd} USDC`;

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
   * Send Tip directly from the Feed in USDC or SOL
   */
  const sendTip = async (toHandle: string, amountUsd: number) => {
    const amount = payToken === "SOL" ? Number((amountUsd / SOL_PRICE_USD).toFixed(3)) : amountUsd;
    setTipOpenPostId(null);
    try {
      await fetch("/api/tips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toHandle, amount, token: payToken }),
      });
      showToast(
        `Tipped @${toHandle}`,
        `Sent ${amount} ${payToken} straight from the feed`,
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
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <AsciiMatrixTexture />
      <StardustBackdrop />
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between bg-[var(--bg)]/85 px-4 shadow-[0_1px_0_var(--border)] backdrop-blur-xl lg:hidden">
        <Link href="/">
          <SpartaLogo size={30} />
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setNotificationsOpen(true)}
            className="gloss-card relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-2)]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadAlertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--live)] text-[9px] font-extrabold text-white">
                {Math.min(9, unreadAlertCount)}
              </span>
            )}
          </button>
          <button
            onClick={toggleTheme}
            className="gloss-card flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-2)]"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setAuthOpen(true)}
            className="gloss-cta rounded-full px-3.5 py-1.5 text-xs font-semibold"
          >
            {user ? `@${user.handle}` : onboardingProfile ? `@${onboardingProfile.handle}` : "Sign in"}
          </button>
        </div>
      </header>

      {/* Main 3-Column Sticky Ergonomic Shell */}
      <div className="mx-auto flex max-w-[1320px] items-start gap-6 px-3 py-4 sm:px-6 lg:py-6">
        {/* LEFT RAIL — Sticky & Snappy Collapsible Navigation */}
        <aside
          className={`sticky top-5 hidden max-h-[calc(100vh-2.5rem)] shrink-0 flex-col justify-between overflow-y-auto no-scrollbar transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
            sidebarCollapsed ? "w-[74px]" : "w-[248px]"
          }`}
        >
          <div className="space-y-4">
            <div
              className={`flex items-center ${
                sidebarCollapsed ? "flex-col gap-2.5" : "justify-between px-1.5"
              }`}
            >
              <Link href="/" title="SPARTA Home">
                <SpartaLogo
                  size={34}
                  showWordmark={!sidebarCollapsed}
                  subtitle={sidebarCollapsed ? undefined : "Trade the game"}
                />
              </Link>
              <div className={`flex items-center gap-1.5 ${sidebarCollapsed ? "flex-col" : ""}`}>
                <button
                  onClick={toggleTheme}
                  className="gloss-card flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-2)] hover:text-[var(--ink)]"
                  aria-label="Toggle Light/Dark Mode"
                  title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                >
                  {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={toggleSidebar}
                  className="gloss-card flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-2)] hover:text-[var(--ink)]"
                  aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                  title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`squircle-sm flex w-full items-center transition ${
                      sidebarCollapsed
                        ? "justify-center p-2.5"
                        : "gap-3 px-3.5 py-2.5 text-[14px] font-semibold"
                    } ${
                      active
                        ? "gloss-card text-[var(--ink)]"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon
                      strokeWidth={active ? 2.1 : 1.75}
                      className={`h-[18px] w-[18px] shrink-0 ${
                        active
                          ? "text-[var(--accent)]"
                          : item.id === "create"
                            ? "text-[var(--gold)]"
                            : "text-[var(--muted)]"
                      }`}
                    />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </nav>

            <button
              onClick={() => setTab("create")}
              title="Create Market · Earn 0.1%"
              className={`gloss-cta flex w-full items-center justify-center rounded-full text-sm font-bold ${
                sidebarCollapsed ? "h-11 w-11 mx-auto p-0" : "gap-2 py-2.5 px-4"
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Create · Earn 0.1%</span>}
            </button>

            <Link
              href={`/u/${encodeURIComponent(user?.handle || "touchline")}`}
              title="Share Profile & Referral Link"
              className={`gloss-surface squircle-sm flex w-full items-center text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)] ${
                sidebarCollapsed ? "justify-center p-2.5" : "justify-between px-3.5 py-2.5"
              }`}
            >
              {!sidebarCollapsed && <span className="truncate">Profile &amp; Referral</span>}
              <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            </Link>

            {/* Notifications & Subtle USD Balance Pill */}
            <button
              onClick={() => setNotificationsOpen(true)}
              title="Live Notifications"
              className={`gloss-surface squircle-sm flex w-full items-center text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)] ${
                sidebarCollapsed ? "relative justify-center p-2.5" : "justify-between px-3.5 py-2.5"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Bell className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                {!sidebarCollapsed && <span>Notifications</span>}
              </span>
              {unreadAlertCount > 0 && (
                <span className="rounded-full bg-[var(--live)] px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                  {unreadAlertCount}
                </span>
              )}
            </button>

            {!sidebarCollapsed && (
              <div className="gloss-surface squircle-sm flex items-center justify-between px-3.5 py-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Available USD
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-sm font-extrabold text-[var(--ink)]">
                      {hideBalance ? "••••••" : `$${userBalanceUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })}`}
                    </span>
                    {!hideBalance && (
                      <span className="text-[10px] font-bold text-[var(--yes)]">+$142.80</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHideBalance(!hideBalance)}
                  className="rounded-full p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                  title="Toggle balance privacy"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Account & Avatar Pack Pill */}
            <button
              onClick={() => (onboardingProfile ? setAuthOpen(true) : setOnboardingOpen(true))}
              title={user ? `${user.displayName} (@${user.handle})` : "Setup profile & avatar"}
              className={`gloss-card squircle-md flex w-full items-center text-left ${
                sidebarCollapsed ? "justify-center p-2" : "justify-between p-2.5"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <PackAvatar packId={onboardingProfile?.avatarId || "spartan-blue"} size={36} />
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-[var(--ink)]">
                      {user
                        ? user.displayName
                        : onboardingProfile
                          ? `@${onboardingProfile.handle}`
                          : "Pick Avatar"}
                    </div>
                    <div className="truncate text-[11px] text-[var(--muted)]">
                      {user
                        ? `@${user.handle}`
                        : onboardingProfile
                          ? `${onboardingProfile.favoriteSports.slice(0, 2).join(" · ")}`
                          : "10s Setup · Avatar Pack"}
                    </div>
                  </div>
                )}
              </div>
              {!sidebarCollapsed && (
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--muted)]" />
              )}
            </button>
          </div>
        </aside>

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

                {/* Inline 1-Click Token & Stake Pill */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPayToken(payToken === "USDC" ? "SOL" : "USDC")}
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
                      placeholder="Drop a match take... attach a live market or let fans bet on your call."
                      className="w-full resize-none bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                    />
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

              {/* X-Style Social Feed Stream */}
              <div className="space-y-4">
                {filteredPosts.map((post) => {
                  const isHotTakeWithoutMarket = post.taggedMarketIds.length === 0;
                  const liked = Boolean(likedIds[post.id]);

                  return (
                    <article key={post.id} className="gloss-card squircle-lg p-4 sm:p-5">
                      {/* Post Header with Verified Badge, Follow Button & Private Winnings */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-extrabold text-[var(--ink)]">
                            {post.authorName
                              .split(/\s+/)
                              .map((s) => s[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1 text-sm font-bold text-[var(--ink)]">
                              <Link
                                href={`/u/${encodeURIComponent(post.authorHandle)}`}
                                className="hover:text-[var(--accent)] hover:underline"
                              >
                                {post.authorName}
                              </Link>
                              {post.authorTier !== "Open" && (
                                <BadgeCheck className="h-4 w-4 text-[var(--accent)]" />
                              )}
                              <Link
                                href={`/u/${encodeURIComponent(post.authorHandle)}`}
                                className="font-medium text-[var(--muted)] hover:text-[var(--ink)]"
                              >
                                @{post.authorHandle}
                              </Link>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--muted)]">
                              <span className="tabular-nums">
                                {post.authorHandle === "touchline"
                                  ? "14.2k"
                                  : post.authorHandle === "xg_oracle"
                                    ? "28.9k"
                                    : "6.4k"}{" "}
                                followers
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setFollowedHandles((prev) => ({
                                    ...prev,
                                    [post.authorHandle]: !prev[post.authorHandle],
                                  }))
                                }
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                  followedHandles[post.authorHandle]
                                    ? "bg-[var(--surface-2)] text-[var(--ink-2)]"
                                    : "bg-[var(--accent-soft)] text-[var(--accent)]"
                                }`}
                              >
                                {!followedHandles[post.authorHandle] && (
                                  <UserPlus className="h-2.5 w-2.5" />
                                )}
                                {followedHandles[post.authorHandle] ? "Following" : "Follow"}
                              </button>
                            </div>
                          </div>
                        </div>

                        {post.positionBadge && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--yes)] tabular-nums"
                            title="Winnings and stake size are private by default"
                          >
                            Backed {post.positionBadge.outcome.toUpperCase()} @{" "}
                            {Math.round(post.positionBadge.entryPrice * 100)}¢
                            <EyeOff className="h-3 w-3 opacity-70" />
                          </span>
                        )}
                      </div>

                      {/* Post Body — Clickable to Full Post Detail & Comments */}
                      <Link
                        href={`/app/post/${encodeURIComponent(post.id)}`}
                        className="mt-3 block text-[15px] leading-relaxed text-[var(--ink)] transition hover:text-[var(--accent)]"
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
                                        <ClubBadge code={mt.home.abbr} size={18} />
                                        <span>
                                          {mt.home.score !== null
                                            ? `${mt.home.score}–${mt.away.score}`
                                            : "vs"}
                                        </span>
                                        <ClubBadge code={mt.away.abbr} size={18} />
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

                                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--muted)] tabular-nums">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]">
                                    Signal: {Math.round(sig.modelYesProb * 100)}% YES (+{sig.edgePct}%{" "}
                                    {sig.recommendedSide.toUpperCase()})
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--yes)]" />
                                    {mk.resolutionSource.split("·")[0].trim()}
                                  </span>
                                  <span>Vol ${(mk.volume24h / 1000).toFixed(1)}k</span>
                                  {mk.creatorFeeBps > 0 && (
                                    <span className="font-semibold text-[var(--gold)]">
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

                      {/* X-Style Engagement & Tip Action Bar */}
                      <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs font-semibold text-[var(--muted)]">
                        <button
                          type="button"
                          onClick={() =>
                            setLikedIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                          }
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

                        {/* Tip Button + Inline Popover */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setTipOpenPostId(tipOpenPostId === post.id ? null : post.id)
                            }
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[var(--gold)] transition hover:bg-[var(--gold-soft)]"
                          >
                            <Coins className="h-4 w-4" />
                            <span>Tip</span>
                          </button>

                          {tipOpenPostId === post.id && (
                            <div className="gloss-card squircle-md absolute bottom-9 right-0 z-20 flex items-center gap-1.5 p-2">
                              <span className="px-1 text-[11px] font-bold text-[var(--muted)]">
                                {payToken}:
                              </span>
                              {[1, 5, 10].map((amt) => (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => sendTip(post.authorHandle, amt)}
                                  className="gloss-surface rounded-full px-2.5 py-1 text-xs font-bold text-[var(--ink)] hover:border-[var(--gold)] tabular-nums"
                                >
                                  {formatStakeChip(amt)}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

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
          ) : tab === "matches" ? (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  Live &amp; Upcoming Matches
                </h1>
                <p className="text-sm text-[var(--muted)]">
                  Default sports odds powered by World. Tap any match for live stats and instant markets.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(feed?.matches ?? []).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMatch(m)}
                    className="gloss-card squircle-md p-4 text-left"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[var(--muted)]">{m.league}</span>
                      <span
                        className={
                          m.status === "live"
                            ? "font-bold text-[var(--live)] tabular-nums"
                            : "text-[var(--muted)]"
                        }
                      >
                        {m.status === "live" ? `● ${m.clock}` : m.clock.slice(0, 14)}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5 text-sm font-bold text-[var(--ink)]">
                      <div className="flex justify-between">
                        <span>{m.home.name}</span>
                        <span className="tabular-nums">{m.home.score ?? "–"}</span>
                      </div>
                      <div className="flex justify-between text-[var(--ink-2)]">
                        <span>{m.away.name}</span>
                        <span className="tabular-nums">{m.away.score ?? "–"}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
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
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                Your Active Positions
              </h1>
              {feed && feed.positions.length > 0 ? (
                <div className="space-y-3">
                  {feed.positions.map((p) => (
                    <div key={p.id} className="gloss-card squircle-md flex items-center justify-between gap-4 p-4">
                      <div>
                        <div className="text-sm font-bold text-[var(--ink)]">{p.marketQuestion}</div>
                        <div className="mt-1 flex items-center gap-2 text-xs font-semibold text-[var(--muted)] tabular-nums">
                          <span className={p.outcome === "yes" ? "text-[var(--yes)]" : "text-[var(--no)]"}>
                            {p.outcome.toUpperCase()} · {p.shares.toFixed(1)} shares
                          </span>
                          <span>Avg {(p.avgEntryPrice * 100).toFixed(0)}¢</span>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-base font-extrabold text-[var(--ink)]">
                          ${p.marketValueUsd.toFixed(2)}
                        </div>
                        <div
                          className={`text-xs font-bold ${
                            p.unrealizedPnlUsd >= 0 ? "text-[var(--yes)]" : "text-[var(--no)]"
                          }`}
                        >
                          {p.unrealizedPnlUsd >= 0 ? "+" : ""}${p.unrealizedPnlUsd.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="gloss-card squircle-lg p-8 text-center">
                  <Zap className="mx-auto h-7 w-7 text-[var(--accent)]" />
                  <p className="mt-2 text-sm font-bold text-[var(--ink)]">No open positions yet</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Tap YES or NO on any post in the feed for an instant 1-click fill.
                  </p>
                  <button
                    onClick={() => setTab("feed")}
                    className="gloss-cta mt-4 rounded-full px-5 py-2 text-xs font-bold"
                  >
                    Go to Feed
                  </button>
                </div>
              )}
            </div>
          ) : tab === "rewards" ? (
            <div className="space-y-4">
              <div className="gloss-card squircle-lg p-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--gold)]">
                  <Award className="h-3.5 w-3.5" /> Creator Rewards
                </span>
                <h1 className="mt-3 text-2xl font-extrabold text-[var(--ink)]">
                  Earn 0.1% on every trade your markets bring.
                </h1>
                <p className="mt-1 text-sm text-[var(--ink-2)]">
                  Paid weekly in USDC straight to your wallet. No follower minimum required.
                </p>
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
                    <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-[var(--ink)] tabular-nums">
                      <ClubBadge code={m.home.abbr} size={20} />
                      <span>
                        {m.home.score !== null ? `${m.home.score} – ${m.away.score}` : "vs"}
                      </span>
                      <ClubBadge code={m.away.abbr} size={20} />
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
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around bg-[var(--surface)]/95 py-2 shadow-[0_-1px_0_var(--border)] backdrop-blur-xl lg:hidden">
        {[
          { id: "feed" as const, icon: Compass, label: "Feed" },
          { id: "matches" as const, icon: Radio, label: "Live" },
          { id: "create" as const, icon: Flame, label: "Create" },
          { id: "portfolio" as const, icon: Wallet, label: "Portfolio" },
          { id: "settings" as const, icon: Settings, label: "Settings" },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] font-bold ${
                active ? "text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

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
          try {
            localStorage.setItem("sparta_onboarding_v1", JSON.stringify(profile));
          } catch {
            // ignore
          }
          showToast(
            `Welcome @${profile.handle}`,
            `Feed tuned for ${profile.favoriteSports.slice(0, 3).join(", ")}`,
            "accent"
          );
        }}
      />
    </div>
  );
}
