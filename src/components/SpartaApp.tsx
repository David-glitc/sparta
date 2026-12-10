"use client";

import { applyTheme } from "@/lib/theme";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePrivy } from "@privy-io/react-auth";
import {
  useWallets as useSolanaWallets,
  useSignAndSendTransaction,
} from "@privy-io/react-auth/solana";
import { AlertTriangle, ArrowUpRight, Award, CheckCircle as BadgeCheck, BarChart2 as BarChart3, Bell, Check, CheckCircle as CheckCircle2, ChevronDown, ChevronUp, DollarSign as Coins, Copy, Flame, Heart, LogOut, MessageCircle, Moon, Plus, Radio, RefreshCw, Repeat as Repeat2, Search, Send, Share2, Sun, TrendingUp, X, Zap } from "@/components/icons";
import type { LiveSportsNewsItem } from "@/lib/live-news";
import {
  type AlertItem,
  type CreatorAccrual,
  type Market,
  type Match,
  type Position,
  type SocialPost,
  type VenueCapabilities,
} from "@/lib/types";
import { PublicKey } from "@solana/web3.js";
import {
  SOLANA_CHAIN,
  b58Encode,
  buildCreateMarketTransactions,
  buildTradeTransaction,
  confirmDevnetTx,
  serializeUnsignedTx,
} from "@/lib/solana-tx";
import {
  GoogleIcon,
  KalshiIcon,
  PolymarketIcon,
  SolIcon,
  UsdcIcon,
  WorldIcon,
  XLogoIcon,
} from "./BrandIcons";
import type { AuthUser } from "./AuthModal";
import { readAuthUser } from "@/lib/session";
import { ClubBadge } from "./ClubBadge";
import { SportIcon } from "./SportIcons";
import { OutcomeButton } from "./OutcomeButton";
import { PackAvatar } from "./AvatarPacks";
import { SportsAnalyticsCard } from "./SportsAnalyticsCard";
import { LiveEventsHub } from "./LiveEventsHub";
import { UserHoverCard } from "./UserHoverCard";
import { McpSetupCard } from "./McpSetupCard";
import { CoinGeckoPulseCard } from "./CoinGeckoPulseCard";
import { SettingsToggle } from "./SettingsToggle";
import { LIVE_SEASONS, type SeasonBanner } from "@/lib/sports-assets";
import { formatMatchScoreBadge } from "@/lib/sports-format";
import { playClickSound, playFillSound, playTipSound } from "@/lib/sound";
import { executeTip, TipError } from "@/lib/solana-tip-client";
import { solscanTxUrl } from "@/lib/solana-tip";
import { feedQuery, rememberTeams, savedSports, savedTeams } from "@/lib/interests";
import { LeaderboardView } from "./LeaderboardView";
import { EquityCurveChart } from "./EquityCurveChart";
import { DepositModal } from "./DepositModal";
import { PullToRefresh } from "./PullToRefresh";
import { ShareSheet } from "./ShareSheet";
import { copyText } from "@/lib/clipboard";
import { asRecord, isRecord, ownApiBody, ownArrayField } from "@/lib/json-guards";
import { extractSportsEntities } from "@/lib/sports-entity-index";
import type { CreateMarketPrefill } from "./CreateMarketFlow";
import type {
  FaucetResponse,
  LaunchResponse,
  OrderFillResponse,
  OrdersResponse,
  ProfileResponse,
  StreakResponse,
  WalletResponse,
} from "@/lib/api-responses";
// Vercel React Best Practices: dynamic imports for non-critical drawers & heavy subviews
const AuthModal = dynamic(() => import("./AuthModal").then((m) => m.AuthModal), { ssr: false });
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
const OnboardingModal = dynamic(
  () => import("./OnboardingModal").then((m) => m.OnboardingModal),
  { ssr: false }
);

function avatarPackForHandle(handle: string): string {
  const packs = ["av-1", "av-2", "av-3", "av-4"];
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) >>> 0;
  }
  return packs[hash % packs.length] ?? "av-1";
}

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

const FEED_LISTS = ["matches", "markets", "posts", "positions", "accruals", "alerts", "venues"] as const;

/** Whether a /api/feed body has every list the feed needs; the items come from our own server. */
function isFeedPayload(body: unknown): body is FeedPayload {
  return isRecord(body) && FEED_LISTS.every((key) => Array.isArray(body[key]));
}

interface ToastNotice {
  id: string;
  title: string;
  subtitle: string;
  tone: "yes" | "gold" | "accent";
}

const SEASON_STATUS: Record<SeasonBanner["status"], string> = {
  "LIVE NOW": "Live now",
  "ONGOING SEASON": "In season",
  "FINALE WEEK": "Finale week",
};

function timeAgo(iso: string): string {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m`;
  if (secs < 86_400) return `${Math.floor(secs / 3600)}h`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const SOL_PRICE_FALLBACK = 185;

// Background photo per sport for the feed spotlight (files in public/sports). "esports" holds UFC fights.
const HERO_IMAGE: Record<string, string> = { football: "football", basketball: "basketball", tennis: "tennis", motorsport: "racing", esports: "ufc" };

export function SpartaApp({
  initialTab = "feed",
  initialFeed = null,
}: {
  initialTab?: AppTab;
  initialFeed?: FeedPayload | null;
}) {
  const [tab, setTab] = useState<AppTab>(initialTab);
  const [solPriceUsd, setSolPriceUsd] = useState<number>(SOL_PRICE_FALLBACK);
  useEffect(() => {
    const unmounted = new AbortController();
    void (async () => {
      try {
        const price = await import("@/lib/coingecko").then((m) => m.fetchSolPriceUsd());
        if (!unmounted.signal.aborted && price > 0) setSolPriceUsd(price);
      } catch {
        // fallback stays SOL_PRICE_FALLBACK
      }
    })();
    return () => {
      unmounted.abort();
    };
  }, []);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("for-you");
  const [sportFilter, setSportFilter] = useState<"all" | "football" | "basketball" | "motorsport" | "tennis" | "esports">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dark, setDark] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [localAlerts, setLocalAlerts] = useState<AlertItem[]>([]);
  const [userBalanceUsd, setUserBalanceUsd] = useState<number>(0);
  const [userSolBalance, setUserSolBalance] = useState<number>(0);
  const [liveOrders, setLiveOrders] = useState<
    Array<{
      id: string;
      marketId: string;
      marketQuestion: string;
      outcome: string;
      side?: "buy" | "sell";
      amountUsd: number;
      shares: number;
      avgPrice: number;
      currentPrice: number;
      createdAt: string;
    }>
  >([]);
  const [depositOpen, setDepositOpen] = useState(false);
  const [liveNews, setLiveNews] = useState<LiveSportsNewsItem[]>([]);
  const [pendingNews, setPendingNews] = useState<LiveSportsNewsItem[]>([]);
  const [refreshingWire, setRefreshingWire] = useState(false);
  const [streakInfo, setStreakInfo] = useState<{
    currentStreak: number;
    longestStreak: number;
    points: number;
    tier: string;
  }>({ currentStreak: 0, longestStreak: 0, points: 0, tier: "Initiate" });
  const [liveNotifs, setLiveNotifs] = useState<
    Array<{ id: string; title: string; body: string; href?: string; read: boolean; createdAt: string }>
  >([]);

  // User & Settings (Live Privy Auth)
  const {
    ready: privyReady,
    authenticated: privyAuthenticated,
    user: privyUser,
    login: privyLogin,
    logout: privyLogout,
    linkTwitter,
    linkGoogle,
  } = usePrivy();
  const [showXOnProfile, setShowXOnProfile] = useState<boolean>(true);
  const [showEmailOnProfile, setShowEmailOnProfile] = useState<boolean>(false);
  const [deleteStepOpen, setDeleteStepOpen] = useState<boolean>(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState<string>("");
  const [copiedSettingsWallet, setCopiedSettingsWallet] = useState<boolean>(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const { wallets: spartaWallets } = useSolanaWallets();
  const solanaTx = useSignAndSendTransaction();
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [payToken, setPayToken] = useState<PayToken>("USDC");
  const [defaultStakeUsd, setDefaultStakeUsd] = useState<number>(25);
  const [slippagePct, setSlippagePct] = useState<number>(1.0);
  const [oneClickEnabled, setOneClickEnabled] = useState<boolean>(true);
  const [liveAlertsEnabled, setLiveAlertsEnabled] = useState<boolean>(true);

  // Data (hydrated instantly from SSR initialFeed — zero blank skeleton flash!)
  const [feed, setFeed] = useState<FeedPayload | null>(initialFeed);
  const [loading, setLoading] = useState(!initialFeed);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [selectedMarketDetail, setSelectedMarketDetail] = useState<Market | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  // Social Feed Interactions
  const [postBody, setPostBody] = useState("");
  const [taggedMarketId, setTaggedMarketId] = useState("");
  const [posting, setPosting] = useState(false);
  const [likedIds, setLikedIds] = useState<Partial<Record<string, boolean>>>({});
  const [repostedIds, setRepostedIds] = useState<Partial<Record<string, boolean>>>({});
  const [followedHandles, setFollowedHandles] = useState<Partial<Record<string, boolean>>>({});
  const [tipOpenPostId, setTipOpenPostId] = useState<string | null>(null);
  const [shareOpenPostId, setShareOpenPostId] = useState<string | null>(null);
  const [postTipBoostUsd, setPostTipBoostUsd] = useState<Record<string, number>>({});
  const [claimableRebateUsd, setClaimableRebateUsd] = useState(0);
  const [portfolioStatusTab, setPortfolioStatusTab] = useState<"open" | "closed">("open");
  const [selectedSeason, setSelectedSeason] = useState<SeasonBanner | null>(null);
  const [copyLeader, setCopyLeader] = useState<string | null>(null);
  const [copyRefresh, setCopyRefresh] = useState(0);

  // Create Market pre-fill state (for Polymarket / Hot Take / News -> Market conversion)
  const [createQuestion, setCreateQuestion] = useState("Cole Palmer to score or assist vs Liverpool?");
  const [createRule, setCreateRule] = useState(
    "Resolves YES if the player records a goal or official assist in regular time."
  );
  const [createMarketPrefill, setCreateMarketPrefill] = useState<CreateMarketPrefill | null>(null);
  const [creatingMarket, setCreatingMarket] = useState(false);
  const [insightsExpanded, setInsightsExpanded] = useState(false);
  const [createdMarketModal, setCreatedMarketModal] = useState<{
    id: string;
    question: string;
    league: string;
  } | null>(null);
  const [copiedReferralLink, setCopiedReferralLink] = useState(false);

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
      const savedUser = localStorage.getItem("sparta_privy_user_v2");
      if (savedUser) {
        const parsed = readAuthUser(JSON.parse(savedUser));
        if (
          parsed &&
          parsed.walletAddress !== "7xSP...9kR2" &&
          !(typeof parsed.walletAddress === "string" && parsed.walletAddress.includes("...")) &&
          parsed.handle !== "alex_sports"
        ) {
          setUser(parsed);
        } else {
          localStorage.removeItem("sparta_privy_user_v2");
        }
      }
      const savedOwnerProfile = localStorage.getItem("sparta_owner_profile_v1");
      if (savedOwnerProfile) {
        const ownerAvatar = asRecord(JSON.parse(savedOwnerProfile)).avatarUrl;
        if (typeof ownerAvatar === "string" && ownerAvatar) setUserAvatarUrl(ownerAvatar);
      }
      const savedPrefs = localStorage.getItem("sparta_prefs_v2");
      if (savedPrefs) {
        const p = asRecord(JSON.parse(savedPrefs));
        if (p.payToken === "USDC" || p.payToken === "SOL") setPayToken(p.payToken);
        if (typeof p.defaultStakeUsd === "number" && p.defaultStakeUsd > 0) setDefaultStakeUsd(p.defaultStakeUsd);
        if (typeof p.slippagePct === "number" && p.slippagePct > 0) setSlippagePct(p.slippagePct);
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
    applyTheme(next);
  };

  const feedPostsRef = useRef<SocialPost[]>(initialFeed?.posts ?? []);
  feedPostsRef.current = feed?.posts ?? [];

  const pollLiveNews = useCallback(async (detectNew: boolean) => {
    try {
      const r = await fetch("/api/news");
      if (!r.ok) return;
      const incoming = ownArrayField<LiveSportsNewsItem>(await r.json(), "items") ?? [];
      if (incoming.length === 0) return;
      setLiveNews(incoming.slice(0, 6));

      if (!detectNew) return;
      const currentPosts = feedPostsRef.current;
      if (currentPosts.length === 0) return;

      const existingKeys = new Set<string>();
      for (const p of currentPosts) {
        existingKeys.add(p.id);
        const h = p.newsCard?.headline.trim().toLowerCase();
        if (h) existingKeys.add(h);
      }

      const fresh = incoming.filter((item) => {
        const key = item.headline.trim().toLowerCase();
        return !existingKeys.has(`news-${item.id}`) && !existingKeys.has(key);
      });

      if (fresh.length > 0) {
        setPendingNews((prev) => {
          const seen = new Set(prev.map((i) => i.headline.trim().toLowerCase()));
          const merged = [...prev];
          for (const item of fresh) {
            const key = item.headline.trim().toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              merged.unshift(item);
            }
          }
          return merged.slice(0, 20);
        });
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void pollLiveNews(false);
  }, [pollLiveNews]);

  useEffect(() => {
    if (tab !== "feed") return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        void pollLiveNews(true);
      }
    }, 25_000);
    return () => { clearInterval(id); };
  }, [tab, pollLiveNews]);

  const refreshUserOrders = useCallback(async (walletAddr?: string) => {
    if (!walletAddr) {
      setLiveOrders([]);
      return;
    }
    try {
      const r = await fetch(`/api/orders?wallet=${encodeURIComponent(walletAddr)}`, {
        cache: "no-store",
      });
      const d = ownApiBody<OrdersResponse>(r.ok ? await r.json() : null);
      setLiveOrders(Array.isArray(d.orders) ? d.orders : []);
    } catch {
      setLiveOrders([]);
    }
  }, []);

  useEffect(() => {
    if (!user?.walletAddress) {
      setUserBalanceUsd(0);
      setUserSolBalance(0);
      setLiveOrders([]);
      return;
    }
    const addr = user.walletAddress;
    Promise.all([
      fetch(`/api/solana?address=${encodeURIComponent(addr)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`/api/devnet/faucet?wallet=${encodeURIComponent(addr)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([solJson, faucetJson]) => {
        const solData = ownApiBody<WalletResponse>(solJson);
        const faucetData = ownApiBody<FaucetResponse>(faucetJson);
        const mainnetUsdc = solData.ok && solData.wallet ? solData.wallet.usdcBalance || 0 : 0;
        const mainnetSol = solData.ok && solData.wallet ? solData.wallet.solBalance || 0 : 0;
        const betaUsdc = faucetData.ok && faucetData.claimed ? Number(faucetData.betaUsdcBalance) || 0 : 0;
        const betaSol = faucetData.ok && faucetData.claimed ? Number(faucetData.solDripped) || 0 : 0;
        setUserBalanceUsd(Number((mainnetUsdc + betaUsdc).toFixed(2)));
        setUserSolBalance(Number((mainnetSol + betaSol).toFixed(4)));
      })
      .catch(() => {});

    void refreshUserOrders(addr);

    fetch(`/api/streaks?wallet=${encodeURIComponent(addr)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const d = ownApiBody<StreakResponse>(json);
        if (d.ok) {
          setStreakInfo({
            currentStreak: Number(d.currentStreak) || 0,
            longestStreak: Number(d.longestStreak) || 0,
            points: Number(d.points) || 0,
            tier: d.tier || "Initiate",
          });
        }
      })
      .catch(() => {});

    fetch(`/api/notifications?wallet=${encodeURIComponent(addr)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const notifications = ownArrayField<(typeof liveNotifs)[number]>(d, "notifications");
        if (asRecord(d).ok === true && notifications) {
          setLiveNotifs(notifications);
        }
      })
      .catch(() => {});
  }, [user?.walletAddress, refreshUserOrders]);

  // Auto-sync live Privy session into SPARTA user state
  useEffect(() => {
    if (!privyReady) return;
    if (!privyAuthenticated || !privyUser) {
      setUser((prev) => (prev?.privyId ? null : prev));
      return;
    }

    const solWallet =
      privyUser.linkedAccounts.find(
        (a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana"
      ) || privyUser.linkedAccounts.find((a) => a.type === "wallet");

    const walletAddress =
      (solWallet && "address" in solWallet ? solWallet.address : undefined) ||
      privyUser.wallet?.address;

    const email = privyUser.email?.address || privyUser.google?.email;
    const twitterHandle = privyUser.twitter?.username;
    const displayName =
      privyUser.google?.name ||
      privyUser.twitter?.name ||
      (email ? email.split("@")[0] : undefined) ||
      (walletAddress ? `Player ${walletAddress.slice(0, 4)}` : "Spartan");

    const cleanHandle = (
      twitterHandle ||
      (email ? email.split("@")[0] : undefined) ||
      (walletAddress ? `sol_${walletAddress.slice(0, 6).toLowerCase()}` : "spartan")
    )
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 18);

    const initials = displayName
      .split(/\s+/)
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const synced: AuthUser = {
      handle: cleanHandle || "spartan",
      displayName,
      avatarInitials: initials || "SP",
      authMethod: walletAddress && !email ? "wallet" : "google",
      email,
      walletAddress,
      privyId: privyUser.id,
    };

    setUser(synced);
    if (privyUser.twitter?.profilePictureUrl) {
      setUserAvatarUrl((prev) => prev || privyUser.twitter?.profilePictureUrl || null);
    }
    try {
      localStorage.setItem("sparta_privy_user_v2", JSON.stringify(synced));
    } catch {
      // ignore
    }

    // Trigger post-Privy-sign-in onboarding ONLY for first-time authenticated users
    const onboardKey = `sparta_onboarded_${privyUser.id}`;
    let alreadyOnboarded = false;
    try {
      alreadyOnboarded = localStorage.getItem(onboardKey) === "1";
    } catch {
      alreadyOnboarded = false;
    }
    if (!alreadyOnboarded) {
      let alive = true;
      fetch(`/api/profile?handle=${encodeURIComponent(synced.handle)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!alive) return;
          const p = ownApiBody<ProfileResponse>(data).profile;
          const hasSavedProfile = Boolean(
            p && (p.bio || (Array.isArray(p.favoriteClubs) && p.favoriteClubs.length > 0))
          );
          if (hasSavedProfile) {
            try {
              localStorage.setItem(onboardKey, "1");
            } catch {
              // ignore
            }
          } else {
            setOnboardingOpen(true);
          }
        })
        .catch(() => {
          if (alive) setOnboardingOpen(true);
        });
      return () => {
        alive = false;
      };
    }
  }, [privyReady, privyAuthenticated, privyUser]);

  // Hydrate saved user avatar URL from D1 profile
  useEffect(() => {
    if (!user?.handle) {
      setUserAvatarUrl(null);
      return;
    }
    let alive = true;
    fetch(`/api/profile?handle=${encodeURIComponent(user.handle)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive) return;
        const avatar = ownApiBody<ProfileResponse>(data).profile?.avatarUrl;
        if (typeof avatar === "string" && avatar.trim()) {
          setUserAvatarUrl(avatar);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user?.handle]);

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
    setUserAvatarUrl(null);
    try {
      localStorage.removeItem("sparta_privy_user_v2");
    } catch {
      // ignore
    }
  };

  // The feed is ordered for this visitor: who they follow, the sports they picked and the teams
  // they have traded. A ref, so the 10s refresh always sends the latest without restarting.
  const followsKey = Object.keys(followedHandles)
    .filter((h) => followedHandles[h])
    .sort()
    .join(",");
  const interestsRef = useRef({ handle: user?.handle, follows: followsKey });
  interestsRef.current = { handle: user?.handle, follows: followsKey };

  const loadFeed = useCallback(async (forceRefresh = false) => {
    try {
      const { handle, follows } = interestsRef.current;
      const qs = feedQuery({
        handle,
        follows: follows ? follows.split(",") : [],
        sports: savedSports(),
        teams: savedTeams(),
      });
      const sep = qs ? "&" : "?";
      const url = forceRefresh ? `/api/feed${qs}${sep}refresh=1` : `/api/feed${qs}`;
      const res = await fetch(url, { cache: "no-store" });
      const body: unknown = res.ok ? await res.json() : null;
      // A body that isn't a feed (an error page, a half-deployed route) keeps the last good feed.
      if (isFeedPayload(body)) setFeed(body);
    } catch {
      // Offline or a dropped connection: keep showing the last feed; the next tick retries.
    } finally {
      setLoading(false);
    }
  }, []);

  const handleManualWireRefresh = useCallback(async () => {
    if (refreshingWire) return;
    playClickSound();
    setRefreshingWire(true);
    try {
      const [newsRes] = await Promise.all([
        fetch("/api/news?refresh=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        loadFeed(true),
      ]);
      const newsItems = ownArrayField<LiveSportsNewsItem>(newsRes, "items");
      if (newsItems) {
        setLiveNews(newsItems.slice(0, 6));
      }
      setPendingNews([]);
    } finally {
      setRefreshingWire(false);
    }
  }, [refreshingWire, loadFeed]);

  const handleMergePendingNews = useCallback(() => {
    if (pendingNews.length === 0) return;
    playClickSound();
    const handleBySource: Record<string, string> = {
      ESPN: "espn_wire",
      "BBC Sport": "bbc_sport",
      "Sky Sports": "sky_sports",
      "The Guardian": "guardian_sport",
      "CBS Sports": "cbs_sports",
    };
    const incomingPosts: SocialPost[] = pendingNews.map((item) => {
      const sourceName = item.source;
      return {
        id: `news-${item.id}`,
        authorHandle: handleBySource[sourceName] || "espn_wire",
        authorName: sourceName,
        authorTier: "Partner",
        brierScore: 0.12,
        body: item.description ? `${item.headline}\n${item.description}` : item.headline,
        taggedMarketIds: [],
        likes: 0,
        replies: 0,
        createdAt: item.publishedAt,
        newsCard: {
          sport: item.sport,
          headline: item.headline,
          description: item.description,
          url: item.url,
          imageUrl: item.imageUrl,
          source: sourceName,
        },
      };
    });

    setFeed((prev) => {
      if (!prev) return prev;
      const seenIds = new Set<string>();
      const seenHeadlines = new Set<string>();
      const merged: SocialPost[] = [];
      for (const post of [...incomingPosts, ...prev.posts]) {
        const h = post.newsCard?.headline.trim().toLowerCase();
        if (seenIds.has(post.id) || (h && seenHeadlines.has(h))) continue;
        seenIds.add(post.id);
        if (h) seenHeadlines.add(h);
        merged.push(post);
      }
      return { ...prev, posts: merged };
    });
    setPendingNews([]);
    // Sync full ranked feed & market attachments in background
    void loadFeed(false);
  }, [pendingNews, loadFeed]);

  useEffect(() => {
    // Prices and scores refresh on their own; only while the tab is visible, and at once on return.
    void loadFeed();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void loadFeed();
    }, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void loadFeed();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadFeed]);

  // Re-rank soon after a follow, unfollow or sign-in instead of waiting for the next tick.
  const firstInterests = useRef(true);
  useEffect(() => {
    if (firstInterests.current) {
      firstInterests.current = false;
      return;
    }
    const id = setTimeout(() => { void loadFeed(); }, 600);
    return () => { clearTimeout(id); };
  }, [followsKey, user?.handle, loadFeed]);

  const matchMap = useMemo(
    () => new Map((feed?.matches ?? []).map((m) => [m.id, m])),
    [feed?.matches]
  );

  const marketMap = useMemo(
    () => new Map((feed?.markets ?? []).map((m) => [m.id, m])),
    [feed?.markets]
  );

  // Strictly per-user open positions derived ONLY from the signed-in user's wallet-scoped live orders
  const userPositions = useMemo<Position[]>(() => {
    if (!user?.walletAddress || liveOrders.length === 0) return [];
    const posMap = new Map<string, Position>();
    // Replay oldest -> newest so buys open/add and sells reduce/close positions accurately
    const chronological = [...liveOrders].reverse();
    for (const o of chronological) {
      const outcome: "yes" | "no" = o.outcome === "no" ? "no" : "yes";
      const isSell = o.side === "sell";
      const key = `${o.marketId}:${outcome}`;
      const mk = marketMap.get(o.marketId);
      const currentPrice = mk ? (outcome === "yes" ? mk.yesPrice : mk.noPrice) : o.currentPrice;
      const existing = posMap.get(key);
      if (existing) {
        if (isSell) {
          const remainingShares = Math.max(0, existing.shares - o.shares);
          const ratio = existing.shares > 0 ? remainingShares / existing.shares : 0;
          existing.shares = Number(remainingShares.toFixed(3));
          existing.costBasisUsd = Number((existing.costBasisUsd * ratio).toFixed(2));
        } else {
          const totalShares = existing.shares + o.shares;
          const totalCost = existing.costBasisUsd + o.amountUsd;
          existing.shares = Number(totalShares.toFixed(3));
          existing.costBasisUsd = Number(totalCost.toFixed(2));
          existing.avgEntryPrice = totalShares > 0 ? Number((totalCost / totalShares).toFixed(4)) : existing.avgEntryPrice;
        }
        existing.currentPrice = currentPrice;
        existing.marketValueUsd = Number((existing.shares * currentPrice).toFixed(2));
        existing.unrealizedPnlUsd = Number((existing.marketValueUsd - existing.costBasisUsd).toFixed(2));
        existing.unrealizedPnlPct = Number(
          ((existing.unrealizedPnlUsd / Math.max(existing.costBasisUsd, 1)) * 100).toFixed(1)
        );
      } else if (!isSell) {
        const mv = Number((o.shares * currentPrice).toFixed(2));
        const pnl = Number((mv - o.amountUsd).toFixed(2));
        posMap.set(key, {
          id: `pos_${o.id}`,
          marketId: o.marketId,
          marketQuestion: o.marketQuestion,
          venue: mk?.venue ?? "pm-amm",
          outcome,
          shares: Number(o.shares.toFixed(3)),
          avgEntryPrice: o.avgPrice,
          currentPrice,
          costBasisUsd: Number(o.amountUsd.toFixed(2)),
          marketValueUsd: mv,
          unrealizedPnlUsd: pnl,
          unrealizedPnlPct: Number(((pnl / Math.max(o.amountUsd, 1)) * 100).toFixed(1)),
          openedAt: o.createdAt,
          mode: "solana-devnet",
        });
      }
    }
    return Array.from(posMap.values()).filter((p) => p.shares > 0.001);
  }, [user?.walletAddress, liveOrders, marketMap]);

  const filteredPosts = useMemo(() => {
    let list = feed?.posts ?? [];
    if (feedFilter === "hot-takes") list = list.filter((p) => p.taggedMarketIds.length === 0);
    if (feedFilter === "live") list = list.filter((p) => p.taggedMarketIds.length > 0);
    if (sportFilter !== "all") {
      list = list.filter((p) => {
        if (p.taggedMarketIds.length === 0) {
          if (p.newsCard?.suggestedSport) return p.newsCard.suggestedSport === sportFilter;
          return sportFilter === "football";
        }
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
    if (!user) {
      privyLogin();
      return;
    }
    const idemKey = `sparta_sell_${pos.id}_${Date.now()}`;
    try {
      // --- Live Privy Solana signing ---
      let txSignature: string | undefined;
      if (user.walletAddress) {
        const connectedWallet =
          spartaWallets.find((w) => w.address === user.walletAddress) ?? spartaWallets.at(0);
        const market = marketMap.get(pos.marketId);
        if (!connectedWallet) {
          throw new Error("Solana wallet still initializing — please retry in a moment.");
        }
        if (!market) {
          throw new Error("Market not found for position");
        }
        const tx = await buildTradeTransaction({
          wallet: new PublicKey(connectedWallet.address),
          market,
          side: "sell",
          outcome: pos.outcome,
          amountUsd: Math.max(1, Number(pos.marketValueUsd.toFixed(2))),
          slippageBps: Math.round(slippagePct * 100),
        });
        const { signature } = await solanaTx.signAndSendTransaction({
          transaction: serializeUnsignedTx(tx),
          wallet: connectedWallet,
          chain: SOLANA_CHAIN,
          options: { skipSimulation: true, optimisticBroadcast: true },
        });
        txSignature = b58Encode(signature);
      }
      const res = await fetch("/api/orders", {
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
          walletAddress: user.walletAddress,
          mode: user.walletAddress ? "solana-devnet" : "simulation",
          txSignature,
          traderHandle: user.handle,
        }),
      });
      const data = ownApiBody<{ error: string; orderId: string }>(await res.json());
      if (!res.ok) {
        showToast("Cash out failed", data.error || "Please try again", "gold");
        return;
      }
      setUserBalanceUsd((b) => Number((b + pos.marketValueUsd).toFixed(2)));
      setLiveOrders((prev) => [
        {
          id: data.orderId || idemKey,
          marketId: pos.marketId,
          marketQuestion: pos.marketQuestion,
          outcome: pos.outcome,
          side: "sell",
          amountUsd: Math.max(1, Number(pos.marketValueUsd.toFixed(2))),
          shares: pos.shares,
          avgPrice: pos.currentPrice,
          currentPrice: pos.currentPrice,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast(
        `Cashed Out · +$${pos.marketValueUsd.toFixed(2)} USDC`,
        `Closed ${pos.outcome.toUpperCase()} (${pos.shares.toFixed(1)} shares) at market`,
        "yes"
      );
    } catch (err) {
      showToast("Cash out failed", err instanceof Error ? err.message : "Please try again", "gold");
    }
  };

  /**
   * True 1-Click Instant Order Execution (Honest Live Balance Check — No Silent Mock Fills!)
   */
  const executeOneClickOrder = async (market: Market, outcome: "yes" | "no") => {
    if (!privyAuthenticated || !user) {
      privyLogin();
      return;
    }
    if (userBalanceUsd < defaultStakeUsd) {
      playClickSound();
      showToast(
        `Insufficient USDC balance ($${userBalanceUsd.toFixed(2)})`,
        "Fund your Solana wallet to place live orders",
        "gold"
      );
      setDepositOpen(true);
      return;
    }
    const idemKey = `sparta_1c_${market.id}_${outcome}_${Date.now()}`;
    try {
      // --- Live Privy Solana signing ---
      let txSignature: string | undefined;
      if (user.walletAddress) {
        const connectedWallet =
          spartaWallets.find((w) => w.address === user.walletAddress) ?? spartaWallets.at(0);
        if (!connectedWallet) {
          throw new Error("Solana wallet still initializing — please retry in a moment.");
        }
        const tx = await buildTradeTransaction({
          wallet: new PublicKey(connectedWallet.address),
          market,
          side: "buy",
          outcome,
          amountUsd: defaultStakeUsd,
          slippageBps: Math.round(slippagePct * 100),
        });
        const { signature } = await solanaTx.signAndSendTransaction({
          transaction: serializeUnsignedTx(tx),
          wallet: connectedWallet,
          chain: SOLANA_CHAIN,
          options: { skipSimulation: true, optimisticBroadcast: true },
        });
        txSignature = b58Encode(signature);
      }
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
          walletAddress: user.walletAddress,
          mode: user.walletAddress ? "solana-devnet" : "simulation",
          txSignature,
          traderHandle: user.handle,
        }),
      });
      const data = ownApiBody<OrderFillResponse>(await res.json());
      if (!res.ok || data.averagePrice === undefined) throw new Error(data.error || "Order failed");
      const fillCents = (data.averagePrice * 100).toFixed(0);

      const tradedMatch = market.matchId ? matchMap.get(market.matchId) : undefined;
      if (tradedMatch) rememberTeams([tradedMatch.home.abbr, tradedMatch.away.abbr]);

      const displayAmount =
        payToken === "SOL"
          ? `${(defaultStakeUsd / solPriceUsd).toFixed(3)} SOL`
          : `$${defaultStakeUsd} USDC`;

      playFillSound();
      showToast(
        `Instant Fill · ${outcome.toUpperCase()} @ ${fillCents}¢`,
        `${displayAmount} → ${Number(data.shares).toFixed(1)} shares · Max win $${Number(data.shares).toFixed(2)}`,
        "yes"
      );
      setUserBalanceUsd((b) => Math.max(0, Number((b - defaultStakeUsd).toFixed(2))));
      setLocalAlerts((prev) => [
        {
          id: `fill_${Date.now()}`,
          type: "fill",
          title: `Filled ${outcome.toUpperCase()} @ ${fillCents}¢`,
          body: `${displayAmount} on "${market.question}" → Max payout $${Number(data.shares).toFixed(2)}`,
          marketId: market.id,
          priority: "high",
          createdAt: new Date().toISOString(),
          read: false,
        },
        ...prev,
      ]);
      await Promise.all([loadFeed(), refreshUserOrders(user.walletAddress)]);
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
    if (!user) {
      setTipOpenPostId(null);
      privyLogin();
      return;
    }
    const connectedWallet =
      spartaWallets.find((w) => w.address === user.walletAddress) ?? spartaWallets.at(0);
    if (!connectedWallet) {
      showToast("Wallet still loading", "Give it a second, then tap Tip again.", "gold");
      return;
    }
    const amount = payToken === "SOL" ? Number((amountUsd / solPriceUsd).toFixed(4)) : amountUsd;
    setTipOpenPostId(null);
    try {
      const { txSignature } = await executeTip({
        fromWallet: connectedWallet.address,
        toHandle,
        amount,
        token: payToken,
        postId,
        signAndSend: async (transaction) => {
          const { signature } = await solanaTx.signAndSendTransaction({
            transaction,
            wallet: connectedWallet,
            chain: SOLANA_CHAIN,
            options: { skipSimulation: true, optimisticBroadcast: true },
          });
          return b58Encode(signature);
        },
      });
      if (postId) {
        setPostTipBoostUsd((prev) => ({
          ...prev,
          [postId]: Number(((prev[postId] ?? 0) + amountUsd).toFixed(2)),
        }));
      }
      playTipSound();
      showToast(
        `Tipped @${toHandle} · ${payToken === "SOL" ? `${amount} SOL` : `$${amountUsd.toFixed(2)}`}`,
        `Confirmed on Solana Devnet · ${solscanTxUrl(txSignature)}`,
        "gold"
      );
      await Promise.all([loadFeed(), refreshUserOrders(user.walletAddress)]);
    } catch (err) {
      showToast(
        "Tip didn't go through",
        err instanceof TipError ? err.message : "Nothing was sent. Please try again.",
        "gold"
      );
    }
  };

  const openCreateMarketWithPrefill = useCallback((prefill: CreateMarketPrefill) => {
    setCreateQuestion(prefill.question);
    if (prefill.resolutionRule) setCreateRule(prefill.resolutionRule);
    setCreateMarketPrefill({ ...prefill });
    playClickSound();
    setTab("create");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const openPolymarketInCreateFlow = useCallback(
    (mk: Market) => {
      openCreateMarketWithPrefill({
        question: mk.question,
        league: mk.league,
        sport: mk.sport,
        initialYesPrice: mk.yesPrice,
        oracleAdapter: "ESPN Official Box Score",
        resolutionRule:
          mk.resolutionRule ||
          `Resolves YES if "${mk.question.replace(/\?$/, "")}" occurs per verified ESPN Official Box Score results.`,
        sourceMarketId: mk.id,
        sourceLabel: mk.venue === "world" ? "World Market" : "Polymarket Live",
      });
    },
    [openCreateMarketWithPrefill]
  );

  /**
   * Convert any Hot Take in the feed directly into a Creator Market!
   */
  const turnTakeIntoMarket = (post: SocialPost) => {
    const cleanQ = post.body
      .replace(/^hot take:\s*/i, "")
      .replace(/\.$/, "")
      .trim();
    const question = cleanQ.endsWith("?") ? cleanQ : `${cleanQ}?`;
    const detected = extractSportsEntities(cleanQ);
    const primary = detected.find((e) => e.kind === "club" || e.kind === "athlete");
    openCreateMarketWithPrefill({
      question,
      league: primary?.league || "Premier League",
      sport: primary?.sport || "football",
      initialYesPrice: 0.5,
      oracleAdapter: "ESPN Official Box Score",
      resolutionRule: `Resolves YES if "${cleanQ}" occurs per official competition match report.`,
      sourceLabel: `@${post.authorHandle}'s Take`,
    });
  };

  /**
   * Convert a Breaking News Story in the feed into a pre-filled Create Market review screen
   */
  const turnNewsIntoMarket = (post: SocialPost) => {
    const headline = (post.newsCard?.headline || post.body)
      .replace(/\s+/g, " ")
      .replace(/[.!]+$/, "")
      .trim();
    const fallbackQuestion = headline.endsWith("?")
      ? headline
      : `Will ${headline.charAt(0).toLowerCase()}${headline.slice(1)}?`;
    const question = post.newsCard?.suggestedQuestion || fallbackQuestion;
    const league = post.newsCard?.suggestedLeague || post.newsCard?.sport || "Premier League";
    const oracleAdapter = post.newsCard?.suggestedOracleAdapter || "ESPN Official Box Score";
    openCreateMarketWithPrefill({
      question,
      league,
      sport: post.newsCard?.suggestedSport,
      initialYesPrice: 0.5,
      oracleAdapter,
      resolutionRule: `Resolves YES if "${question.replace(/\?$/, "")}" is officially confirmed by ${oracleAdapter} and ${post.newsCard?.source || "ESPN"} league records before market close.`,
      sourceLabel: post.newsCard?.source || "Breaking News",
    });
  };

  const handlePublishPost = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!postBody.trim()) return;
    if (!user) {
      privyLogin();
      return;
    }
    setPosting(true);
    try {
      await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          authorHandle: user.handle,
          authorName: user.displayName,
          body: postBody,
          taggedMarketIds: taggedMarketId ? [taggedMarketId] : [],
        }),
      });
      setPostBody("");
      setTaggedMarketId("");
      showToast("Take published", "Live in the SPARTA feed", "accent");
      await Promise.all([loadFeed(), refreshUserOrders(user.walletAddress)]);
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
    if (!user) {
      privyLogin();
      return;
    }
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
    payToken === "SOL" ? `${(usd / solPriceUsd).toFixed(2)} SOL` : `$${usd}`;

  const allAlerts = useMemo(
    () => [...localAlerts, ...(feed?.alerts ?? [])],
    [localAlerts, feed?.alerts]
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
        <main className="relative z-10 min-w-0 flex-1 space-y-4 pb-28 lg:pb-12">
          {/* Live Privy Sign-In CTA Banner when signed out */}
          {privyReady && !privyAuthenticated && !user && (
            <div className="gloss-card squircle-md flex flex-wrap items-center justify-between gap-3 border-[var(--accent)]/30 bg-[var(--accent-soft)]/50 px-4 py-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-[var(--ink)]">
                  Sign in with X or Google to Trade &amp; Post
                </div>
                <div className="text-xs text-[var(--muted)]">
                  Connect Google, X, Email, or Solana for 1-click USDC trades, tipping &amp; creator markets.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  privyLogin();
                }}
                className="gloss-cta inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
              >
                <Zap className="h-3.5 w-3.5" />
                Sign In / Connect X
              </button>
            </div>
          )}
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
              <div className="sticky top-16 z-30 -mx-3 flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-xl sm:mx-0 sm:rounded-[20px] sm:border sm:pr-3 lg:top-4">
                <div role="tablist" aria-label="Feed" className="flex flex-1 items-stretch sm:flex-none">
                  {(
                    [
                      { id: "for-you", label: "For You" },
                      { id: "hot-takes", label: "Hot Takes" },
                      { id: "live", label: "Live Markets" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      role="tab"
                      aria-selected={feedFilter === f.id}
                      onClick={() => { setFeedFilter(f.id); }}
                      className={`relative flex h-12 flex-1 items-center justify-center px-3 text-[13px] sm:px-4 sm:text-[14px] transition hover:bg-[var(--surface-2)] sm:flex-none ${
                        feedFilter === f.id ? "font-semibold text-[var(--ink)]" : "font-medium text-[var(--muted)]"
                      }`}
                    >
                      {f.label}
                      {feedFilter === f.id && (
                        <span className="absolute bottom-0 left-1/2 h-[3px] w-12 -translate-x-1/2 rounded-full bg-[var(--accent-2)]" />
                      )}
                    </button>
                  ))}
                </div>

                {/* Inline 1-Click Token, Stake & Live Refresh Flywheel */}
                <div className="hidden items-center gap-1.5 sm:flex">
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
                    onClick={() => { setDefaultStakeUsd(
                        defaultStakeUsd === 10
                          ? 25
                          : defaultStakeUsd === 25
                            ? 50
                            : defaultStakeUsd === 50
                              ? 100
                              : 10
                      ); }
                    }
                    className="gloss-surface inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--accent)] tabular-nums"
                    title="Cycle 1-click stake"
                  >
                    <Zap className="h-3 w-3" />
                    {formatStakeChip(defaultStakeUsd)}
                  </button>
                  {payToken === "SOL" && (
                    <span className="text-[10px] text-[var(--muted)] block mt-0.5">
                      Data by CoinGecko API
                    </span>
                  )}
                </div>
              </div>

              {/* Sport Quick-Filter Strip (Football · NBA · F1 · Tennis · UFC) + Live Wire Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
                <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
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
                      onClick={() => { setSportFilter(sp.id); }}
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
                <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1 pl-2.5 pr-1 text-[11px] font-semibold text-[var(--muted)]">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                  <span>Live Wire · 5 Networks</span>
                  <button
                    type="button"
                    onClick={handleManualWireRefresh}
                    disabled={refreshingWire}
                    title="Refresh live sports wire"
                    aria-label="Refresh live sports wire"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--ink-2)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingWire ? "animate-spin" : ""}`} />
                  </button>
                </div>
              </div>

              {/* Collapsible Featured Market & Sports Intelligence Insights */}
              {(feed?.markets.at(0) || (feed?.matches.length ?? 0) > 0) && (() => {
                const liveMk = feed?.markets.find((mk) => mk.matchId && matchMap.get(mk.matchId)?.status === "live");
                const heroMk = liveMk ?? feed?.markets.at(0);
                const heroMt = heroMk?.matchId ? matchMap.get(heroMk.matchId) : undefined;
                const isLive = heroMt?.status === "live";
                const heroYes = heroMk ? Math.round(heroMk.yesPrice * 100) : 50;
                const heroNo = heroMk ? Math.round(heroMk.noPrice * 100) : 50;
                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 shadow-xs">
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setInsightsExpanded((v) => !v);
                        }}
                        aria-expanded={insightsExpanded}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                            isLive
                              ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                              : "bg-[var(--accent-soft)] text-[var(--accent)]"
                          }`}
                        >
                          {isLive && <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />}
                          {isLive ? "Live" : "Featured"}
                        </span>
                        <span className="truncate text-xs font-bold text-[var(--ink)]">
                          {heroMk ? heroMk.question : "Featured Market & Sports Insights"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          setInsightsExpanded((v) => !v);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-2)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        {insightsExpanded ? "Hide Insights" : "Show Insights"}
                        {insightsExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {insightsExpanded && (
                      <div className="space-y-3">
                        {heroMk && (
                          <div className="squircle-lg relative overflow-hidden bg-[#070B14] text-white shadow-xl">
                            <img
                              src={`/sports/${HERO_IMAGE[heroMt?.sport ?? "football"]}.jpg`}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover opacity-45"
                            />
                            <div className="absolute inset-0 bg-[#050810]/80" />
                            <div className="relative z-10 p-4 sm:p-5">
                              <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                                {isLive ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-rose-300 tabular-nums">
                                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-rose-400" />
                                    Live{heroMt.clock ? ` · ${heroMt.clock}` : ""}
                                  </span>
                                ) : (
                                  <span className="truncate rounded-full bg-white/10 px-2.5 py-0.5 text-white/80">
                                    {heroMk.reason ?? "Featured market"}
                                  </span>
                                )}
                                <Link
                                  href={`/app/market/${encodeURIComponent(heroMk.id)}`}
                                  className="inline-flex items-center gap-1 text-blue-300 hover:text-white"
                                >
                                  Full market <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                              </div>

                              {heroMt && (
                                <div className="mt-3 flex items-center justify-between gap-2">
                                  <ClubBadge
                                    code={heroMt.home.abbr} logo={heroMt.home.logo}
                                    name={heroMt.home.shortName || heroMt.home.name}
                                    sport={heroMt.sport}
                                    size={18}
                                    className="[&_span]:text-white"
                                  />
                                  <span className="shrink-0 rounded-xl bg-white/10 px-3 py-1 text-[17px] font-semibold tabular-nums">
                                    {formatMatchScoreBadge(heroMt)}
                                  </span>
                                  <ClubBadge
                                    code={heroMt.away.abbr} logo={heroMt.away.logo}
                                    name={heroMt.away.shortName || heroMt.away.name}
                                    sport={heroMt.sport}
                                    size={18}
                                    className="[&_span]:text-white"
                                  />
                                </div>
                              )}

                              <div className="mt-3 text-[16px] font-semibold leading-snug tracking-[-0.01em] text-white sm:text-[17px]">
                                {heroMk.question}
                              </div>

                              <div className="dark mt-4 grid grid-cols-2 gap-2.5">
                                <OutcomeButton side="yes" priceCents={heroYes} stakeUsd={defaultStakeUsd} onClick={() => executeOneClickOrder(heroMk, "yes")} />
                                <OutcomeButton side="no" priceCents={heroNo} stakeUsd={defaultStakeUsd} onClick={() => executeOneClickOrder(heroMk, "no")} />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Compact Sports Intelligence & Edge Visualization Card */}
                        <SportsAnalyticsCard
                          matches={feed?.matches ?? []}
                          markets={feed?.markets ?? []}
                          onLaunchPmAmm={(mk) => {
                            openPolymarketInCreateFlow(mk);
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Competitions: one tap opens fixtures, results and the oracle for that league */}
              <div className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
                {LIVE_SEASONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { setSelectedSeason(s); }}
                    className="group relative min-w-[208px] shrink-0 snap-start overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition hover:border-[var(--border-strong)] active:scale-[0.99]"
                  >
                    <SportIcon
                      sport={s.sport}
                      size={132}
                      strokeWidth={1.2}
                      className="pointer-events-none absolute -bottom-10 -right-8 text-[var(--ink)] opacity-[0.11] transition duration-500 group-hover:rotate-12 group-hover:opacity-[0.16] dark:opacity-[0.14]"
                    />
                    <div className="relative flex items-center gap-1.5 text-[12px] font-medium text-[var(--muted)]">
                      <SportIcon sport={s.sport} size={14} />
                      {s.sportLabel}
                    </div>
                    <div className="relative mt-2 line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--ink)]">
                      {s.title}
                    </div>
                    <div className="relative mt-3 flex items-center gap-1.5 text-[12px] font-medium text-[var(--ink-2)] tabular-nums">
                      {s.status === "LIVE NOW" && <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />}
                      {SEASON_STATUS[s.status]}
                      <span className="text-[var(--faint)]">·</span>
                      <span className="text-[var(--muted)]">{s.volumeLabel.replace(/ live vol$/, "")} traded</span>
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
                    onChange={(e) => { setSearchQuery(e.target.value); }}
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
              <form onSubmit={handlePublishPost} className="group/composer gloss-card squircle-lg p-4">
                <div className="flex gap-3">
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-2)]">
                    {userAvatarUrl ? (
                      <img
                        src={userAvatarUrl}
                        alt={user?.displayName || "Profile"}
                        width={36}
                        height={36}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                    ) : (
                      <PackAvatar packId={avatarPackForHandle(user?.handle || "sparta")} size={36} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <textarea
                      rows={2}
                      value={postBody}
                      onChange={(e) => { setPostBody(e.target.value); }}
                      maxLength={500}
                      placeholder="Drop a match take... tag #Saka, #Arsenal or attach a live market."
                      className="w-full resize-none bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                    />
                    {/* Tag suggestions only while writing; the search box above already shows the same tags for browsing. */}
                    <div className={`mt-1.5 flex-wrap items-center gap-1 ${postBody ? "flex" : "hidden group-focus-within/composer:flex"}`}>
                      {["#Saka", "#Arsenal", "#Tatum", "#Hamilton", "#Alcaraz"].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setPostBody((b) => (b.includes(chip) ? b : `${b.trim()} ${chip} `.trimStart()));
                          }}
                          className="rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                      <select
                        value={taggedMarketId}
                        onChange={(e) => { setTaggedMarketId(e.target.value); }}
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

              {/* Sub-Second Breaking Stories Banner Pill */}
              {pendingNews.length > 0 && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleMergePendingNews}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-[0.98]"
                  >
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
                    <span className="tabular-nums">
                      {pendingNews.length} new breaking {pendingNews.length === 1 ? "story" : "stories"} · Refresh
                    </span>
                    <RefreshCw className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Flat, Compact X-Style Social Feed Stream (Real D1 Posts + Multi-Network Live Sports Wire) */}
<PullToRefresh onRefresh={() => loadFeed(true)}>
              <div className="-mx-3 divide-y divide-[var(--border)] overflow-hidden border-y border-[var(--border)] bg-[var(--surface)] sm:mx-0 sm:rounded-[26px] sm:border sm:shadow-[var(--gloss-shadow)]">
                {filteredPosts.length === 0 && (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-bold text-[var(--ink)]">No matching posts or wire items yet</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Drop a live match take above or clear your filter to see breaking live sports wire updates.
                    </p>
                  </div>
                )}
                {filteredPosts.map((post) => {
                  const isNewsWire = Boolean(post.newsCard);
                  const tradeTxSig = post.txSignature || post.tradeCard?.txSignature;
                  const isTradeActivity = Boolean(post.tradeCard || tradeTxSig);
                  const isHotTakeWithoutMarket = !isNewsWire && !isTradeActivity && post.taggedMarketIds.length === 0;
                  const liked = Boolean(likedIds[post.id]);
                  const postAvatarId = avatarPackForHandle(post.authorHandle);

                  return (
                    <article key={post.id} className="flex gap-2.5 px-3.5 py-3 sm:gap-3 transition hover:bg-[var(--surface-2)]/40 sm:px-5 sm:py-4">
                      {isNewsWire ? (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] max-sm:h-8 max-sm:w-8">
                          <Radio className="h-4 w-4" />
                        </div>
                      ) : (
                        <Link href={`/u/${encodeURIComponent(post.authorHandle)}`} className="shrink-0" aria-label={`@${post.authorHandle}`}>
                          <PackAvatar packId={postAvatarId} size={40} className="max-sm:!h-8 max-sm:!w-8" />
                        </Link>
                      )}
                      <div className="min-w-0 flex-1">
                      {post.reason && (
                        <p className="mb-0.5 truncate text-[12px] leading-4 text-[var(--muted)]">{post.reason}</p>
                      )}
                      <div className="flex items-start gap-2">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 text-[15px] leading-5">
                          {isNewsWire && post.newsCard ? (
                            <>
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                                <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                                {post.newsCard.sport}
                              </span>
                              <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)]">
                                {post.newsCard.source || post.authorName}
                              </span>
                              <span className="text-[13px] text-[var(--muted)] tabular-nums">
                                · {timeAgo(post.createdAt)}
                              </span>
                            </>
                          ) : (
                            <>
                              <UserHoverCard
                                handle={post.authorHandle}
                                displayName={post.authorName}
                                tier={post.authorTier}
                                brierScore={post.brierScore}
                              >
                                <Link
                                  href={`/u/${encodeURIComponent(post.authorHandle)}`}
                                  className="truncate font-semibold text-[var(--ink)] hover:underline"
                                >
                                  {post.authorName}
                                </Link>
                              </UserHoverCard>
                              {post.authorTier !== "Open" && (
                                <BadgeCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-label="Verified" />
                              )}
                              <span className="truncate text-[var(--muted)]">
                                @{post.authorHandle} · {timeAgo(post.createdAt)}
                              </span>
                            </>
                          )}
                        </div>
                        {isNewsWire && post.newsCard ? (
                          <a
                            href={post.newsCard.url}
                            target="_blank"
                            rel="noreferrer"
                            title={`View original source on ${post.authorName}`}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            {post.authorName}
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        ) : post.authorHandle !== user?.handle ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                privyLogin();
                                return;
                              }
                              setCopyLeader(post.authorHandle);
                            }}
                            aria-label={`Copy @${post.authorHandle}'s picks`}
                            title="Copy picks"
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--ink)] transition hover:bg-[var(--surface-2)]"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setFollowedHandles((prev) => ({
                                ...prev,
                                [post.authorHandle]: !prev[post.authorHandle],
                              }));
                            }}
                            aria-pressed={Boolean(followedHandles[post.authorHandle])}
                            className={`group/follow h-8 shrink-0 rounded-full px-4 text-[14px] font-semibold transition ${
                              followedHandles[post.authorHandle]
                                ? "border border-[var(--border)] text-[var(--ink)] hover:border-[var(--no)] hover:text-[var(--no-ink)]"
                                : "bg-[var(--ink)] text-[var(--bg)] hover:opacity-85"
                            }`}
                          >
                            {followedHandles[post.authorHandle] ? (
                              <>
                                <span className="group-hover/follow:hidden">Following</span>
                                <span className="hidden group-hover/follow:inline">Unfollow</span>
                              </>
                            ) : (
                              "Follow"
                            )}
                          </button>
                          </div>
                        ) : null}
                      </div>

                      {post.positionBadge && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[var(--muted)] tabular-nums">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${post.positionBadge.outcome === "yes" ? "bg-[var(--yes)]" : "bg-[var(--no)]"}`}
                          />
                          Holding {post.positionBadge.outcome === "yes" ? "Yes" : "No"} from{" "}
                          {Math.round(post.positionBadge.entryPrice * 100)}¢
                        </div>
                      )}

                      {isTradeActivity && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              post.tradeCard?.side === "sell"
                                ? "bg-[var(--no-soft)] text-[var(--no-ink)]"
                                : "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                            }`}
                          >
                            <Zap className="h-3 w-3" />
                            Live Trade
                          </span>
                          {tradeTxSig && (
                            <a
                              href={`https://solscan.io/tx/${encodeURIComponent(tradeTxSig)}?cluster=devnet`}
                              target="_blank"
                              rel="noreferrer"
                              title="Verify Solana Devnet transaction on Solscan"
                              className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              Verified On-Chain
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      )}

                      {isNewsWire && post.newsCard ? (
                        <Link
                          href={`/app/post/${encodeURIComponent(post.id)}`}
                          className="mt-1.5 block group/news"
                        >
                          <div className="text-[15px] font-bold leading-snug text-[var(--ink)] group-hover/news:text-[var(--accent)]">
                            {post.newsCard.headline}
                          </div>
                          {post.newsCard.description && (
                            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[var(--muted)]">
                              {post.newsCard.description}
                            </p>
                          )}
                          {post.newsCard.imageUrl && (
                            <div className="mt-2.5 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
                              <img
                                src={post.newsCard.imageUrl}
                                alt={post.newsCard.headline}
                                loading="lazy"
                                className="max-h-56 w-full object-cover transition duration-300 group-hover/news:scale-[1.01]"
                              />
                            </div>
                          )}
                        </Link>
                      ) : (
                        <Link
                          href={`/app/post/${encodeURIComponent(post.id)}`}
                          className="mt-1 block whitespace-pre-line text-[15px] leading-[1.45] text-[var(--ink)]"
                        >
                          {post.body}
                        </Link>
                      )}

                      {/* News-to-Create-Market 1-Click Template CTA */}
                      {isNewsWire && post.newsCard && post.taggedMarketIds.length === 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
                          <span className="truncate text-[12px] font-medium text-[var(--muted)]">
                            No live market on this story yet
                          </span>
                          <button
                            type="button"
                            onClick={() => { turnNewsIntoMarket(post); }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-white transition hover:brightness-110"
                          >
                            Create Market from this Story →
                          </button>
                        </div>
                      )}

                      {/* Hot Take -> Turn into a Market Suggestion! */}
                      {isHotTakeWithoutMarket && (
                        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] p-3">
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-[var(--ink)]">No market on this yet</div>
                            <div className="text-[12px] text-[var(--muted)]">Launch it and earn 0.1% of what fans trade</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => { turnTakeIntoMarket(post); }}
                            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 text-[13px] font-semibold text-[var(--bg)] transition hover:opacity-85"
                          >
                            <Plus className="h-4 w-4" />
                            Launch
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
                            const entityPills =
                              post.newsCard?.matchedEntityNames && post.newsCard.matchedEntityNames.length > 0
                                ? post.newsCard.matchedEntityNames.slice(0, 2)
                                : extractSportsEntities(mk.question)
                                    .filter((e) => e.sport === mk.sport && (e.kind === "club" || e.kind === "athlete"))
                                    .map((e) => e.name)
                                    .slice(0, 2);

                            return (
                              <div
                                key={mid}
                                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-2xs transition hover:border-[var(--border-strong)] sm:p-4"
                              >
                                {/* Eyebrow: League / Live Match + Entity Pills + Source Badge */}
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                    {mt?.status === "live" && (
                                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--no-soft)] px-2 py-0.5 font-extrabold text-[var(--live)] tabular-nums">
                                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--live)]" />
                                        {mt.clock}
                                      </span>
                                    )}
                                    {mt ? (
                                      <button
                                        type="button"
                                        onClick={() => { setSelectedMatch(mt); }}
                                        className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap font-semibold text-[var(--ink-2)] tabular-nums hover:text-[var(--ink)]"
                                      >
                                        <ClubBadge code={mt.home.abbr} logo={mt.home.logo} name={mt.home.abbr} sport={mt.sport} size={16} />
                                        <span className="font-bold text-[var(--ink)]">{formatMatchScoreBadge(mt)}</span>
                                        <ClubBadge code={mt.away.abbr} logo={mt.away.logo} name={mt.away.abbr} sport={mt.sport} size={16} />
                                      </button>
                                    ) : (
                                      <span className="truncate rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-bold uppercase tracking-wider text-[var(--ink-2)]">
                                        {mk.league}
                                      </span>
                                    )}
                                    {entityPills.map((entName) => (
                                      <span
                                        key={entName}
                                        className="inline-flex shrink-0 items-center rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)]/70 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]"
                                      >
                                        {entName}
                                      </span>
                                    ))}
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {mk.venue === "pm-amm" ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--yes-ink)]">
                                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                                        Live
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-2)]">
                                        {mk.venue === "world" ? (
                                          <WorldIcon size={11} className="text-[var(--muted)]" />
                                        ) : (
                                          <PolymarketIcon size={11} className="text-[var(--muted)]" />
                                        )}
                                        {mk.venue === "world" ? "World" : "Polymarket"}
                                      </span>
                                    )}
                                    {mk.venue === "polymarket" && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          openPolymarketInCreateFlow(mk);
                                        }}
                                        className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-extrabold text-white transition hover:brightness-110"
                                        title="Create this market on SPARTA"
                                      >
                                        Create Market
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => { setSelectedMarketDetail(mk); }}
                                      className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                                      title="Chart"
                                      aria-label="Open price chart"
                                    >
                                      <BarChart3 className="h-3.5 w-3.5" />
                                    </button>
                                    <Link
                                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                                      className="-mr-1.5 flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                                      title="Open full market"
                                      aria-label="Open full market"
                                    >
                                      <ArrowUpRight className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
                                </div>

                                {/* The question */}
                                <Link
                                  href={`/app/market/${encodeURIComponent(mk.id)}`}
                                  className="mt-2 block text-[15px] leading-snug font-bold text-[var(--ink)] hover:text-[var(--accent)]"
                                >
                                  {mk.question}
                                </Link>

                                {/* Where the crowd stands */}
                                <div className="mt-2 flex items-end justify-between gap-3">
                                  <div className="flex items-baseline gap-1.5 tabular-nums">
                                    <span className="text-[22px] leading-none font-bold tracking-[-0.02em] text-[var(--ink)]">{yesPct}%</span>
                                    <span className="text-[12px] font-medium text-[var(--muted)]">implied yes</span>
                                    {Math.round(mk.priceChange24h * 100) !== 0 && (
                                      <span
                                        className={`text-[12px] font-semibold ${mk.priceChange24h > 0 ? "text-[var(--yes-ink)]" : "text-[var(--no-ink)]"}`}
                                      >
                                        {mk.priceChange24h > 0 ? "▲" : "▼"} {Math.abs(Math.round(mk.priceChange24h * 100))}¢
                                      </span>
                                    )}
                                  </div>
                                  {mk.sparkline.length > 2 && (() => {
                                    const pts = mk.sparkline;
                                    const minS = Math.min(...pts);
                                    const maxS = Math.max(...pts);
                                    const rng = Math.max(0.05, maxS - minS);
                                    const d = pts
                                      .map((v, i) => {
                                        const px = (i / (pts.length - 1)) * 88;
                                        const py = 22 - ((v - minS) / rng) * 18;
                                        return `${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
                                      })
                                      .join(" ");
                                    return (
                                      <svg width="88" height="24" viewBox="0 0 88 24" className="shrink-0 overflow-visible" aria-hidden>
                                        <path
                                          d={d}
                                          fill="none"
                                          stroke={mk.priceChange24h >= 0 ? "var(--yes)" : "var(--no)"}
                                          strokeWidth="1.75"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    );
                                  })()}
                                </div>

                                {/* Vote */}
                                {isPool ? (
                                  <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
                                    <OutcomeButton side="yes" size="sm" onClick={() => handleCommitVault(mk, "yes", defaultStakeUsd)} />
                                    <OutcomeButton side="no" size="sm" onClick={() => handleCommitVault(mk, "no", defaultStakeUsd)} />
                                    <button
                                      type="button"
                                      onClick={() => handleCommitVault(mk, "yes", 0, true)}
                                      className="min-h-11 whitespace-nowrap rounded-xl bg-[var(--accent-2)] px-3.5 text-[13px] font-semibold text-white transition hover:brightness-110 sm:rounded-2xl sm:text-[14px]"
                                    >
                                      Open market
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-3 grid grid-cols-2 gap-2">
                                    <OutcomeButton side="yes" priceCents={yesPct} stakeUsd={defaultStakeUsd} onClick={() => executeOneClickOrder(mk, "yes")} />
                                    <OutcomeButton side="no" priceCents={noPct} stakeUsd={defaultStakeUsd} onClick={() => executeOneClickOrder(mk, "no")} />
                                  </div>
                                )}

                                {/* Liquidity & Volume Footer */}
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] font-medium text-[var(--muted)] tabular-nums">
                                  <span className="truncate">
                                    {mk.creatorFeeBps > 0 && (
                                      <span className="hidden sm:inline">@{mk.creatorHandle} · 0.1%</span>
                                    )}
                                  </span>
                                  <span className="inline-flex shrink-0 items-center gap-2">
                                    <span>Liq ${mk.liquidity >= 1000 ? `${(mk.liquidity / 1000).toFixed(1)}k` : mk.liquidity.toLocaleString()}</span>
                                    <span className="text-[var(--faint)]">·</span>
                                    <span>Vol ${mk.volume24h >= 1000 ? `${(mk.volume24h / 1000).toFixed(1)}k` : mk.volume24h.toLocaleString()}</span>
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}


                      {isNewsWire && post.newsCard ? (
                        <div className="-ml-2 mt-2 flex max-w-[360px] items-center justify-between text-[13px] text-[var(--muted)] tabular-nums">
                          <Link
                            href={`/app/post/${encodeURIComponent(post.id)}`}
                            className="group/act inline-flex items-center gap-1 transition hover:text-[var(--accent)]"
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--accent-soft)]">
                              <MessageCircle className="h-[18px] w-[18px]" />
                            </span>
                            Discuss
                          </Link>
                          <button
                            type="button"
                            aria-pressed={liked}
                            onClick={() => {
                              playClickSound();
                              setLikedIds((prev) => ({ ...prev, [post.id]: !liked }));
                            }}
                            className={`group/act inline-flex items-center gap-1 transition hover:text-[var(--no-ink)] ${liked ? "text-[var(--no-ink)]" : ""}`}
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--no-soft)]">
                              <Heart className={`h-[18px] w-[18px] ${liked ? "fill-current" : ""}`} />
                            </span>
                            {post.likes + (liked ? 1 : 0)}
                          </button>
                          <button
                            type="button"
                            aria-label="Share news item"
                            onClick={() => { setShareOpenPostId(post.id); }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                          >
                            <Share2 className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                      <div className="-ml-2 mt-2 flex max-w-[440px] items-center justify-between text-[13px] text-[var(--muted)] tabular-nums">
                        <Link
                          href={`/app/post/${encodeURIComponent(post.id)}`}
                          aria-label={`${post.replies} replies`}
                          className="group/act inline-flex items-center gap-1 transition hover:text-[var(--accent)]"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--accent-soft)]">
                            <MessageCircle className="h-[18px] w-[18px]" />
                          </span>
                          {post.replies}
                        </Link>

                        <button
                          type="button"
                          aria-pressed={Boolean(repostedIds[post.id])}
                          onClick={() => {
                            const next = !repostedIds[post.id];
                            setRepostedIds((prev) => ({ ...prev, [post.id]: next }));
                            if (next) showToast("Reposted", `Shared @${post.authorHandle}'s take`, "accent");
                          }}
                          className={`group/act inline-flex items-center gap-1 transition hover:text-[var(--yes-ink)] ${repostedIds[post.id] ? "text-[var(--yes-ink)]" : ""}`}
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--yes-soft)]">
                            <Repeat2 className="h-[18px] w-[18px]" />
                          </span>
                          {Math.max(4, Math.round(post.likes / 6)) + (repostedIds[post.id] ? 1 : 0)}
                        </button>

                        <button
                          type="button"
                          aria-pressed={liked}
                          onClick={() => {
                            playClickSound();
                            const nextLiked = !liked;
                            setLikedIds((prev) => ({ ...prev, [post.id]: nextLiked }));
                            fetch("/api/posts", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ postId: post.id, action: nextLiked ? "like" : "unlike" }),
                            }).catch(() => {});
                          }}
                          className={`group/act inline-flex items-center gap-1 transition hover:text-[var(--no-ink)] ${liked ? "text-[var(--no-ink)]" : ""}`}
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--no-soft)]">
                            <Heart className={`h-[18px] w-[18px] ${liked ? "fill-current" : ""}`} />
                          </span>
                          {post.likes + (liked ? 1 : 0)}
                        </button>

                        {(() => {
                          const totalTippedUsd = postTipBoostUsd[post.id] ?? 0;
                          return (
                            <div className="relative">
                              <button
                                type="button"
                                aria-expanded={tipOpenPostId === post.id}
                                aria-label={`Tip @${post.authorHandle}`}
                                onClick={() => { setTipOpenPostId(tipOpenPostId === post.id ? null : post.id); }}
                                className="group/act inline-flex items-center gap-1 transition hover:text-[var(--gold)]"
                              >
                                <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--gold-soft)]">
                                  <Coins className="h-[18px] w-[18px]" />
                                </span>
                                {totalTippedUsd > 0 ? `$${totalTippedUsd}` : "Tip"}
                              </button>

                              {tipOpenPostId === post.id && (
                                <div className="absolute bottom-10 right-0 z-20 w-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xl">
                                  <div className="flex items-center justify-between text-[14px] font-semibold text-[var(--ink)]">
                                    <span>Tip @{post.authorHandle}</span>
                                    <span className="text-[12px] font-medium text-[var(--muted)]">{payToken}</span>
                                  </div>
                                  <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                                    {[1, 5, 10, 25].map((amt) => (
                                      <button
                                        key={amt}
                                        type="button"
                                        onClick={() => sendTip(post.authorHandle, amt, post.id)}
                                        className="h-9 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[14px] font-semibold text-[var(--ink)] transition hover:border-[var(--gold)]"
                                      >
                                        ${amt}
                                      </button>
                                    ))}
                                  </div>
                                  <p className="mt-2.5 text-[12px] leading-snug text-[var(--muted)]">
                                    99% goes to @{post.authorHandle}. You get 15% of the fee back.
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <button
                          type="button"
                          aria-label="Share post"
                          onClick={() => { setShareOpenPostId(post.id); }}
                          className="group/act inline-flex items-center transition hover:text-[var(--accent)]"
                        >
                          <span className="flex h-8 w-8 items-center justify-center rounded-full transition group-hover/act:bg-[var(--accent-soft)]">
                            <Share2 className="h-[18px] w-[18px]" />
                          </span>
                        </button>
                      </div>
                      )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {shareOpenPostId && (
                <ShareSheet
                  open={shareOpenPostId === shareOpenPostId}
                  onClose={() => { setShareOpenPostId(null); }}
                  title="SPARTA — Trade the Game"
                  text="Check out this take on SPARTA"
                  url={`${window.location.origin}/app/post/${encodeURIComponent(shareOpenPostId)}`}
                />
              )}
</PullToRefresh>
            </>
          ) : tab === "leaderboard" ? (
            <LeaderboardView
              posts={feed?.posts ?? []}
              markets={feed?.markets ?? []}
              accruals={feed?.accruals ?? []}
            />
          ) : tab === "matches" ? (
            <LiveEventsHub
              matches={feed?.matches ?? []}
              markets={feed?.markets ?? []}
              defaultStakeUsd={defaultStakeUsd}
              onQuickTrade={(mk, side) => void executeOneClickOrder(mk, side)}
              onOpenMatchDrawer={(m) => { setSelectedMatch(m); }}
              onLaunchPmAmm={(mk) => {
                openPolymarketInCreateFlow(mk);
              }}
            />
          ) : tab === "create" ? (
            <CreateMarketFlow
              initialQuestion={createQuestion}
              initialRule={createRule}
              prefill={createMarketPrefill}
              creatorHandle={user?.handle || ""}
              submitting={creatingMarket}
              onPublish={async (payload) => {
                if (!user) {
                  privyLogin();
                  return;
                }
                setCreatingMarket(true);
                try {
                  const sport =
                    payload.sport ??
                    (payload.league.toLowerCase().includes("nba")
                      ? "basketball"
                      : payload.league.toLowerCase().includes("tennis")
                        ? "tennis"
                        : payload.league.toLowerCase().includes("formula")
                          ? "motorsport"
                          : payload.league.toLowerCase().includes("ufc") || payload.league.toLowerCase().includes("boxing")
                            ? "esports"
                            : "football");
                  const connectedWallet =
                    spartaWallets.find((w) => w.address === user.walletAddress) ?? spartaWallets.at(0);
                  let launchTxSignature: string | undefined;
                  let onChainMarketId: number | undefined;
                  if (connectedWallet) {
                    const built = await buildCreateMarketTransactions({
                      wallet: new PublicKey(connectedWallet.address),
                      question: payload.question,
                      sport,
                      oracleAdapter: payload.oracleAdapter,
                      closeAtIso: payload.closeAt,
                      initialYesPrice: payload.initialYesPrice,
                      seedCollateralUsd: payload.seedCollateralUsd,
                    });
                    onChainMarketId = built.onChainMarketId;
                    const { signature: createSig } = await solanaTx.signAndSendTransaction({
                      transaction: serializeUnsignedTx(built.createMarketTx),
                      wallet: connectedWallet,
                      chain: SOLANA_CHAIN,
                      options: { skipSimulation: true, optimisticBroadcast: true },
                    });
                    launchTxSignature = b58Encode(createSig);
                    await confirmDevnetTx(launchTxSignature);
                    const poolTx = await built.buildInitPoolTx();
                    if (poolTx) {
                      try {
                        const { signature: poolSig } = await solanaTx.signAndSendTransaction({
                          transaction: serializeUnsignedTx(poolTx),
                          wallet: connectedWallet,
                          chain: SOLANA_CHAIN,
                          options: { skipSimulation: true, optimisticBroadcast: true },
                        });
                        launchTxSignature = b58Encode(poolSig);
                      } catch {
                        // Market is already created on-chain; pool init can be funded later
                      }
                    }
                  }
                  const res = await fetch("/api/pmamm/launch", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      sourceMarketId: payload.sourceMarketId,
                      sport,
                      league: payload.league,
                      question: payload.question,
                      yesPrice: payload.initialYesPrice,
                      liquidityUsd: Math.max(500, payload.seedCollateralUsd * 10),
                      creatorHandle: user.handle,
                      creatorWallet: connectedWallet?.address ?? user.walletAddress,
                      oracleAdapter: payload.oracleAdapter,
                      closeAt: payload.closeAt,
                      onChainMarketId,
                      txSignature: launchTxSignature,
                    }),
                  });
                  const createdRes = ownApiBody<LaunchResponse>(await res.json());
                  if (!res.ok || !createdRes.market) {
                    throw new Error(createdRes.error || "Could not create market");
                  }
                  const created = createdRes.market;
                  if (user.walletAddress) {
                    fetch("/api/streaks", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        walletAddress: user.walletAddress,
                        handle: user.handle,
                        eventType: "launch_market",
                      }),
                    }).catch(() => {});
                  }
                  await fetch("/api/posts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      authorHandle: user.handle,
                      authorName: user.displayName,
                      body: `Just opened a live market (${payload.oracleAdapter}): "${created.question}" — trade in 1 click.`,
                      taggedMarketIds: [created.id],
                    }),
                  });
                  showToast("Market Live! (+150 pts)", "Oracle verified · You earn 0.1% creator fee share", "yes");
                  setCreateMarketPrefill(null);
                  await Promise.all([loadFeed(), refreshUserOrders(user.walletAddress)]);
                  setCopiedReferralLink(false);
                  setCreatedMarketModal({
                    id: created.id,
                    question: created.question,
                    league: payload.league,
                  });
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

              {user && <CopyingPanel followerHandle={user.handle} refreshKey={copyRefresh} />}

              {/* 1. Live Equity Curve (Zero Mock Series) */}
              {(() => {
                const openPositionsValue = userPositions.reduce(
                  (s, p) => s + p.marketValueUsd,
                  0
                );
                const livePortfolioUsd = user?.walletAddress
                  ? Number((userBalanceUsd + openPositionsValue).toFixed(2))
                  : 0;
                return (
                  <EquityCurveChart
                    currentValueUsd={livePortfolioUsd}
                    subtitle={
                      livePortfolioUsd > 0 ? "Live USDC + open positions" : "Ready to fund"
                    }
                  />
                );
              })()}

              {/* 2. Solid Total Cash & Daily Rebates Card */}
              <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-[#F3F5FA] text-base font-extrabold text-[#0C1220] dark:border-[#232A3E] dark:bg-[#171C2B] dark:text-white">
                      $
                    </div>
                    <div className="tabular-nums">
                      <div className="text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                        Devnet USDC Cash
                      </div>
                      <div className="text-xl font-extrabold text-[#0C1220] dark:text-white">
                        ${userBalanceUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                        {userSolBalance.toFixed(4)} SOL gas balance
                      </div>
                    </div>
                      <span className="text-[9px] text-[#6C778C] dark:text-[#7E879E] block mt-0.5">
                        Data by CoinGecko API
                      </span>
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
                        playClickSound();
                        if (!user) {
                          privyLogin();
                          return;
                        }
                        setDepositOpen(true);
                      }}
                      className="rounded-xl bg-[#4F7DF3] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                    >
                      Deposit USDC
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
                    {claimableRebateUsd > 0 ? "Claim Rebate" : "No Rebates Yet"}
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
                  userPositions.length > 0 ? (
                    <div className="divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
                      {userPositions.map((p) => (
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
                        Claim Starter Funds or explore live sports markets to place your first trade.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            if (!user) {
                              privyLogin();
                              return;
                            }
                            setDepositOpen(true);
                          }}
                          className="rounded-xl bg-[#4F7DF3] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                        >
                          Fund USDC
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setTab("feed");
                            setFeedFilter("live");
                          }}
                          className="rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-5 py-2 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#1A2032] dark:text-white"
                        >
                          Explore Live Markets
                        </button>
                      </div>
                    </div>
                  )
                ) : liveOrders.length > 0 ? (
                  <div className="divide-y divide-[#E4E7EC] dark:divide-[#1A1F2E]">
                    {liveOrders.map((o) => {
                      const val = o.shares * o.currentPrice;
                      const pnl = val - o.amountUsd;
                      return (
                        <Link
                          key={o.id}
                          href={`/app/market/${encodeURIComponent(o.marketId)}`}
                          className="flex items-center justify-between gap-3 py-3 transition hover:opacity-85"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-[#0C1220] dark:text-white">
                              {o.marketQuestion}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold tabular-nums">
                              <span
                                className={
                                  o.outcome === "yes"
                                    ? "text-[#00B86B] dark:text-[#10D87E]"
                                    : "text-[#F04438] dark:text-[#FF5A52]"
                                }
                              >
                                {o.outcome.toUpperCase()} · {o.shares.toFixed(1)} sh
                              </span>
                              <span className="text-[#6C778C] dark:text-[#7E879E]">
                                @ {(o.avgPrice * 100).toFixed(0)}¢ → {(o.currentPrice * 100).toFixed(0)}¢
                              </span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <div className="text-xs font-extrabold text-[#0C1220] dark:text-white">
                              ${val.toFixed(2)}
                            </div>
                            <div
                              className={`text-[11px] font-extrabold ${
                                pnl >= 0
                                  ? "text-[#00B86B] dark:text-[#10D87E]"
                                  : "text-[#F04438] dark:text-[#FF5A52]"
                              }`}
                            >
                              {pnl >= 0 ? "+" : "-"}${Math.abs(pnl).toFixed(2)}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 text-center text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
                    No settled or closed orders recorded yet.
                  </div>
                )}
              </div>
            </div>
          ) : tab === "rewards" ? (
            <div className="space-y-4">
              {/* Streaks, SPARTA Points & Daily Check-in */}
              <div className="gloss-card squircle-lg p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                      <Flame className="h-3.5 w-3.5" /> {streakInfo.tier} · Streaks &amp; Points
                    </span>
                    <h2 className="mt-2 text-xl font-extrabold text-[var(--ink)] tabular-nums">
                      {streakInfo.points.toLocaleString()} SPARTA Points · {streakInfo.currentStreak}-Day Streak
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Earn points daily from trades (+50), creating markets (+150), follows (+15), and check-ins (+25).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user?.walletAddress) {
                        privyLogin();
                        return;
                      }
                      playClickSound();
                      const res = await fetch("/api/streaks", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          walletAddress: user.walletAddress,
                          handle: user.handle,
                          eventType: "checkin",
                        }),
                      });
                      const d = ownApiBody<StreakResponse>(await res.json());
                      if (res.ok && d.ok) {
                        setStreakInfo((prev) => ({
                          ...prev,
                          currentStreak: Number(d.currentStreak) || 0,
                          longestStreak: Number(d.longestStreak) || 0,
                          points: Number(d.points) || 0,
                        }));
                        showToast("Daily Check-In +25 SPARTA Points", `${d.currentStreak}-day streak active`, "yes");
                      }
                    }}
                    className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-extrabold text-white transition hover:brightness-110"
                  >
                    Daily Check-In (+25 pts)
                  </button>
                </div>

                {/* Coming Soon: Player Cards & Collectable Unlocks */}
                <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-3">
                  {[
                    { name: "Genesis Pitch Striker", req: "500 pts · 3-day streak" },
                    { name: "Courtside Oracle Card", req: "1,000 pts · 1 pool launched" },
                    { name: "Paddock Legend Holo", req: "2,500 pts · Top 10% Brier" },
                  ].map((card) => (
                    <div
                      key={card.name}
                      className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[var(--ink)]">{card.name}</span>
                        <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--muted)]">
                          Coming Soon
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--muted)]">{card.req}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Notifications Feed */}
              {liveNotifs.length > 0 && (
                <div className="gloss-card squircle-lg space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                      Live Activity Notifications ({liveNotifs.filter((n) => !n.read).length} unread)
                    </span>
                    {user?.walletAddress && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/notifications", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "mark_read", walletAddress: user.walletAddress }),
                          });
                          setLiveNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
                        }}
                        className="text-[11px] font-bold text-[var(--accent)] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {liveNotifs.slice(0, 8).map((n) => (
                      <div key={n.id} className="flex items-start justify-between gap-2 py-2 text-xs">
                        <div>
                          <div className="font-bold text-[var(--ink)]">{n.title}</div>
                          <div className="text-[var(--muted)]">{n.body}</div>
                        </div>
                        {n.href && (
                          <a href={n.href} className="shrink-0 font-bold text-[var(--accent)] hover:underline">
                            Open →
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
                      <div className="text-base font-extrabold text-[var(--yes-ink)]">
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
            <div className="space-y-5 pb-6">
              {/* Page Header */}
              <div className="px-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                  Settings
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Manage your connected identities, trading defaults, privacy, and scoped AI agent keys.
                </p>
              </div>

              {/* Card 1: Account & Connected Identities */}
              <section className="gloss-card squircle-lg p-5 sm:p-6">
                <div className="mb-4">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Account &amp; Connected Identities
                  </h2>
                </div>

                {/* User Identity Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    {userAvatarUrl ? (
                      <img
                        src={userAvatarUrl}
                        alt={user?.displayName || "Profile"}
                        className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] object-cover"
                      />
                    ) : (
                      <PackAvatar
                        packId={avatarPackForHandle(user?.handle || "sparta")}
                        size={48}
                        className="shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-base font-extrabold text-[var(--ink)]">
                        {user?.displayName || "Not signed in"}
                      </div>
                      <div className="truncate text-xs font-semibold text-[var(--muted)]">
                        {user?.handle ? `@${user.handle}` : "Connect Privy or Solana wallet to trade"}
                      </div>
                    </div>
                  </div>

                  {user?.walletAddress ? (
                    <button
                      type="button"
                      onClick={() => {
                        const address = user.walletAddress;
                        if (!address) return;
                        void copyText(address).then((ok) => {
                          if (!ok) return;
                          playClickSound();
                          setCopiedSettingsWallet(true);
                          setTimeout(() => { setCopiedSettingsWallet(false); }, 1800);
                        });
                      }}
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
                      title={user.walletAddress}
                    >
                      <span className="h-2 w-2 rounded-full bg-[var(--yes)]" />
                      <span className="font-mono tabular-nums">
                        {user.walletAddress.slice(0, 6)}…{user.walletAddress.slice(-4)}
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                        Devnet
                      </span>
                      {copiedSettingsWallet ? (
                        <Check className="h-3.5 w-3.5 text-[var(--yes)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        privyLogin();
                      }}
                      className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                    >
                      Sign In
                    </button>
                  )}
                </div>

                {/* Linked Social Accounts */}
                <div className="mt-4 divide-y divide-[var(--border)]">
                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                        <XLogoIcon size={14} /> X Account
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                        {privyUser?.twitter?.username
                          ? `Connected as @${privyUser.twitter.username}`
                          : "Link your X profile & avatar to SPARTA"}
                      </p>
                    </div>
                    {privyUser?.twitter?.username ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-xs font-bold text-[var(--yes-ink)]">
                        <Check className="h-3 w-3" /> Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          if (!privyAuthenticated) privyLogin();
                          else linkTwitter();
                        }}
                        className="shrink-0 rounded-full bg-[var(--ink)] px-3.5 py-1.5 text-xs font-bold text-[var(--surface)] transition hover:opacity-90"
                      >
                        Connect X
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3.5 pb-0">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                        <GoogleIcon size={14} /> Google Account
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                        {privyUser?.google?.email
                          ? `Connected as ${privyUser.google.email}`
                          : "Link Gmail for seamless sign-in"}
                      </p>
                    </div>
                    {privyUser?.google?.email ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--yes-soft)] px-2.5 py-1 text-xs font-bold text-[var(--yes-ink)]">
                        <Check className="h-3 w-3" /> Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          playClickSound();
                          if (!privyAuthenticated) privyLogin();
                          else linkGoogle();
                        }}
                        className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
                      >
                        Connect Google
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Card 2: Trading Preferences */}
              <section className="gloss-card squircle-lg p-5 sm:p-6">
                <div className="mb-4">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Trading Preferences
                  </h2>
                </div>

                <div className="space-y-4">
                  {/* Payment Token */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[var(--ink-2)]">
                      Default Payment Token
                    </label>
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-2)] p-1">
                      {(["USDC", "SOL"] as PayToken[]).map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setPayToken(tok);
                          }}
                          className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition ${
                            payToken === tok
                              ? "bg-[var(--surface)] text-[var(--ink)] shadow-sm ring-1 ring-[var(--border)]"
                              : "text-[var(--muted)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {tok === "USDC" ? <UsdcIcon size={16} /> : <SolIcon size={16} />}
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Default Stake Segmented Pills */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[var(--ink-2)]">
                      Default 1-Click Stake
                    </label>
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--surface-2)] p-1">
                      {[10, 25, 50, 100].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setDefaultStakeUsd(amt);
                          }}
                          className={`rounded-lg py-2 text-xs font-bold tabular-nums transition ${
                            defaultStakeUsd === amt
                              ? "bg-[var(--accent)] text-white shadow-sm"
                              : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Max Slippage Segmented Pills */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-[var(--ink-2)]">
                      Max Slippage Protection
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-2)] p-1">
                      {[0.5, 1.0, 2.0].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setSlippagePct(s);
                          }}
                          className={`rounded-lg py-2 text-xs font-bold tabular-nums transition ${
                            slippagePct === s
                              ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm ring-1 ring-[var(--accent)]/40"
                              : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {s === 0.5 ? "0.5%" : `${s}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)] pt-2">
                  <SettingsToggle
                    checked={oneClickEnabled}
                    onChange={setOneClickEnabled}
                    tone="emerald"
                    label="Instant 1-Click Trading"
                    description="Tap YES or NO in the feed to submit orders immediately"
                  />
                  <SettingsToggle
                    checked={liveAlertsEnabled}
                    onChange={setLiveAlertsEnabled}
                    tone="emerald"
                    label="Live Goal Alerts"
                    description="Notify immediately when a followed match scores or shifts odds"
                  />
                </div>
              </section>

              {/* Card 3: Appearance & Privacy */}
              <section className="gloss-card squircle-lg p-5 sm:p-6">
                <div className="mb-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Appearance &amp; Privacy
                  </h2>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  <SettingsToggle
                    checked={dark}
                    onChange={() => { toggleTheme(); }}
                    tone="cobalt"
                    icon={dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                    label="Dark Mode"
                    description="Switch between crisp Light Mode and low-glare Dark Mode"
                  />
                  <SettingsToggle
                    checked={showXOnProfile}
                    onChange={setShowXOnProfile}
                    tone="cobalt"
                    label="Show X Handle Publicly"
                    description="Display your linked @handle on your SPARTA public profile"
                  />
                  <SettingsToggle
                    checked={showEmailOnProfile}
                    onChange={setShowEmailOnProfile}
                    tone="cobalt"
                    label="Show Email Publicly"
                    description="Off by default to keep your connected email address private"
                  />
                </div>
              </section>

              {/* Card 4: AI Agent & MCP Security */}
              <section className="gloss-card squircle-lg p-5 sm:p-6">
                <McpSetupCard
                  walletAddress={user?.walletAddress}
                  handle={user?.handle}
                />
              </section>

              {/* Card 5: Session & Danger Zone */}
              <section className="gloss-card squircle-lg space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                      Session
                    </h2>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Sign out of your active Privy session on this device.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      playClickSound();
                      await privyLogout();
                      setUser(null);
                      showToast("Signed out", "Your session has been closed cleanly", "accent");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-xs font-bold text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>

                {/* Isolated Danger Zone */}
                <div className="rounded-xl border border-[var(--no)]/30 bg-[var(--no-soft)]/35 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--no-ink)]">
                        <AlertTriangle className="h-3.5 w-3.5" /> Danger Zone
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-2)]">
                        Permanently delete your SPARTA profile, preferences, streaks, and notifications.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setDeleteStepOpen((v) => !v);
                        setDeleteConfirmText("");
                      }}
                      className="shrink-0 rounded-xl border border-[var(--no)]/40 bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--no-ink)] transition hover:bg-[var(--no)] hover:text-white"
                    >
                      {deleteStepOpen ? "Cancel" : "Delete Account"}
                    </button>
                  </div>

                  {deleteStepOpen && (
                    <div className="mt-3.5 space-y-2.5 border-t border-[var(--no)]/25 pt-3.5">
                      <p className="text-xs text-[var(--ink-2)]">
                        Type <strong className="font-extrabold text-[var(--no-ink)]">DELETE</strong> below to confirm permanent removal.
                      </p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          value={deleteConfirmText}
                          onChange={(e) => { setDeleteConfirmText(e.target.value); }}
                          placeholder='Type "DELETE"'
                          className="h-9 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)] outline-none focus:border-[var(--no)]"
                        />
                        <button
                          type="button"
                          disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                          onClick={async () => {
                            if (user) {
                              await fetch(
                                `/api/profile?handle=${encodeURIComponent(user.handle)}&wallet=${encodeURIComponent(user.walletAddress || "")}`,
                                { method: "DELETE" }
                              ).catch(() => {});
                            }
                            await privyLogout();
                            setUser(null);
                            setDeleteStepOpen(false);
                            setDeleteConfirmText("");
                            showToast("Account Deleted", "Profile removed and signed out", "gold");
                          }}
                          className="h-9 rounded-lg bg-[var(--no)] px-4 text-xs font-extrabold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Confirm Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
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
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--yes-ink)]">
                  <Zap className="h-3 w-3" /> Instant
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {(["USDC", "SOL"] as PayToken[]).map((tok) => (
                  <button
                    key={tok}
                    onClick={() => { setPayToken(tok); }}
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
                    onClick={() => { setDefaultStakeUsd(amt); }}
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

            {/* Live CoinGecko Solana & Fan Token Pulse */}
            <CoinGeckoPulseCard />

            {/* Live Scores Widget */}
            <div className="gloss-card squircle-md p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                  Live Scores
                </span>
                <button
                  onClick={() => { setTab("matches"); }}
                  className="text-xs font-bold text-[var(--accent)] hover:underline"
                >
                  All
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {(feed?.matches ?? []).slice(0, 4).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => { setSelectedMatch(m); }}
                    className="gloss-surface squircle-sm w-full p-2.5 text-left transition hover:bg-[var(--surface-3)]"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="truncate text-[var(--muted)]">{m.league}</span>
                      <span className={m.status === "live" ? "text-[var(--live)]" : "text-[var(--muted)]"}>
                        {m.status === "live" ? `● ${m.clock}` : m.clock.slice(0, 10)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-xs font-bold text-[var(--ink)] tabular-nums">
                      <ClubBadge code={m.home.abbr} logo={m.home.logo} name={m.home.shortName || m.home.name} sport={m.sport} size={18} />
                      <span className="shrink-0">
                        {formatMatchScoreBadge(m)}
                      </span>
                      <ClubBadge code={m.away.abbr} logo={m.away.logo} name={m.away.shortName || m.away.name} sport={m.sport} size={18} />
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
                    <WorldIcon size={18} /> World
                  </span>
                  <span className="rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--yes-ink)]">
                    LIVE
                  </span>
                </div>
                <div className="flex items-center justify-between font-bold text-[var(--ink)]">
                  <span className="inline-flex items-center gap-2">
                    <PolymarketIcon size={18} /> Polymarket
                  </span>
                  <span className="rounded-full bg-[var(--yes-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--yes-ink)]">
                    LIVE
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
                <div className="flex items-center justify-between text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <Flame className="h-4 w-4 text-[var(--gold)]" /> Sports Perps
                  </span>
                  <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>

            {/* Live Breaking Sports News (5-Network Live Wire) */}
            {liveNews.length > 0 && (
              <div className="gloss-card squircle-lg p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
                    Live Sports Wire
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[var(--yes-ink)]">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                    5 NETWORKS
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)]">
                  {liveNews.slice(0, 4).map((item) => (
                    <div key={item.id} className="py-2">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase text-[var(--accent)]">
                        <span>{item.sport}</span>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          title={`Open source on ${item.source}`}
                          className="inline-flex items-center gap-0.5 text-[var(--muted)] hover:text-[var(--accent)]"
                        >
                          {item.source} <ArrowUpRight className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      <Link
                        href={`/app/post/${encodeURIComponent(`news-${item.id}`)}`}
                        className="mt-0.5 block line-clamp-2 text-xs font-bold leading-snug text-[var(--ink)] transition hover:text-[var(--accent)]"
                      >
                        {item.headline}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>

      {copyLeader && user && (
        <CopySheet
          leaderHandle={copyLeader}
          followerHandle={user.handle}
          onClose={() => { setCopyLeader(null); }}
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
                  ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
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
        onClose={() => { setAuthOpen(false); }}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <DepositModal
        open={depositOpen}
        onClose={() => { setDepositOpen(false); }}
        walletAddress={user?.walletAddress}
        onOpenAuth={() => { privyLogin(); }}
        onBalanceSynced={(usdc) => { setUserBalanceUsd(usdc); }}
      />

      {privyAuthenticated && privyUser && (
        <OnboardingModal
          open={onboardingOpen}
          privyId={privyUser.id}
          initialDisplayName={user?.displayName || ""}
          initialHandle={user?.handle || ""}
          walletAddress={user?.walletAddress}
          onClose={() => { setOnboardingOpen(false); }}
          onComplete={(profile) => {
            setOnboardingOpen(false);
            if (profile.avatarUrl) setUserAvatarUrl(profile.avatarUrl);
            setUser((prev) => {
              if (!prev) return prev;
              const updated: AuthUser = {
                ...prev,
                handle: profile.handle,
                displayName: profile.displayName,
                avatarInitials: profile.displayName.slice(0, 2).toUpperCase(),
              };
              try {
                localStorage.setItem("sparta_privy_user_v2", JSON.stringify(updated));
              } catch {
                // ignore
              }
              return updated;
            });
            showToast(`Welcome @${profile.handle}`, "Your personalized live feed is ready", "yes");
            void loadFeed();
          }}
        />
      )}

      {/* Post-Create Market Share & Referral Modal */}
      {createdMarketModal && (() => {
        const refHandle = user?.handle || "sparta";
        const referralUrl = `https://sparta.kierkegaard.space/app/market/${encodeURIComponent(createdMarketModal.id)}?ref=${encodeURIComponent(refHandle)}`;
        const tweetText = `Just launched a live prediction market on @sparta: "${createdMarketModal.question}" — Trade it live: ${referralUrl}`;
        const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        return (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
            onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreatedMarketModal(null);
          }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Market Live and Share"
              className="animate-fill-pop relative w-full max-w-md space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-7"
            >
              <button
                type="button"
                onClick={() => { setCreatedMarketModal(null); }}
                aria-label="Close share modal"
                className="absolute top-4 right-4 rounded-full p-1.5 text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--yes-ink)]">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--yes)]" />
                  Live Market · {createdMarketModal.league}
                </span>
                <h2 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                  Your market is live!
                </h2>
                <p className="text-sm font-semibold leading-snug text-[var(--ink-2)]">
                  {createdMarketModal.question}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  <span>Your Creator Referral Link</span>
                  <span className="text-[var(--yes-ink)]">0.1% Creator Fee</span>
                </div>
                <code className="block truncate rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-xs font-semibold text-[var(--ink)]">
                  {referralUrl}
                </code>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    void copyText(referralUrl).then((ok) => {
                      if (!ok) return;
                      playClickSound();
                      setCopiedReferralLink(true);
                      setTimeout(() => { setCopiedReferralLink(false); }, 2000);
                    });
                  }}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-xs font-extrabold text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  {copiedReferralLink ? (
                    <>
                      <Check className="h-4 w-4 text-[var(--yes-ink)]" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy Referral Link
                    </>
                  )}
                </button>
                <a
                  href={xShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => { playClickSound(); }}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-4 text-xs font-extrabold text-[var(--surface)] transition hover:opacity-90"
                >
                  <XLogoIcon size={14} />
                  Share on X
                </a>
              </div>

              <Link
                href={`/app/market/${encodeURIComponent(createdMarketModal.id)}`}
                onClick={() => {
                  playClickSound();
                  setCreatedMarketModal(null);
                }}
                className="gloss-cta flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold"
              >
                Open Live Market →
              </Link>
            </div>
          </div>
        );
      })()}

      <MatchCentreDrawer
        match={selectedMatch}
        markets={feed?.markets ?? []}
        onClose={() => { setSelectedMatch(null); }}
        onTrade={executeOneClickOrder}
        onCommitVault={handleCommitVault}
      />

      <SeasonDrawer
        season={selectedSeason}
        markets={feed?.markets ?? []}
        defaultStakeLabel={formatStakeChip(defaultStakeUsd)}
        onClose={() => { setSelectedSeason(null); }}
        onOneClickBet={executeOneClickOrder}
      />

      <MarketDetailDrawer
        market={selectedMarketDetail}
        defaultStakeLabel={formatStakeChip(defaultStakeUsd)}
        onClose={() => { setSelectedMarketDetail(null); }}
        onOneClickBet={executeOneClickOrder}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        alerts={allAlerts}
        onClose={() => { setNotificationsOpen(false); }}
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

    </div>
  );
}
