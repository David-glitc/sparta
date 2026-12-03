"use client";

import { applyTheme } from "@/lib/theme";
import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { Award, BarChart2, Bell, Compass, Eye, EyeOff, Flame, Home, Moon, Plus, Radio, Settings, Sidebar, Sliders as SlidersHorizontal, Sun, Award as Trophy, User, CreditCard as Wallet, X } from "@/components/icons";
import { SpartaLogo } from "./SpartaLogo";
import { AsciiMatrixTexture } from "./AsciiMatrixTexture";
import { StardustBackdrop } from "./StardustBackdrop";
import { PackAvatar } from "./AvatarPacks";
import { PwaInstallPill } from "./PwaInstallPill";
import { playClickSound } from "@/lib/sound";
import type { AuthUser } from "./AuthModal";
import { ONBOARDED_EVENT, onboardedUser, type OnboardingProfile } from "./OnboardingModal";
import { AlertItem } from "@/lib/types";

const AuthModal = dynamic(() => import("./AuthModal").then((m) => m.AuthModal), { ssr: false });
const OnboardingModal = dynamic(
  () => import("./OnboardingModal").then((m) => m.OnboardingModal),
  { ssr: false }
);
const NotificationsDrawer = dynamic(
  () => import("./NotificationsDrawer").then((m) => m.NotificationsDrawer),
  { ssr: false }
);

const MOBILE_TABS = [
  { id: "feed", label: "Home", href: "/app", icon: Home },
  { id: "matches", label: "Matches", href: "/app?tab=matches", icon: Radio },
  { id: "leaderboard", label: "Ranks", href: "/app?tab=leaderboard", icon: Trophy },
  { id: "notifications", label: "Notifications", href: "", icon: Bell },
  { id: "portfolio", label: "Portfolio", href: "/app?tab=portfolio", icon: Wallet },
] as const;

const DRAWER_LINKS = [
  { label: "Profile", href: "/app/profile", icon: User },
  { label: "Portfolio", href: "/app?tab=portfolio", icon: Wallet },
  { label: "Rewards", href: "/app?tab=rewards", icon: Award },
  { label: "Leaderboard", href: "/app?tab=leaderboard", icon: BarChart2 },
  { label: "Settings", href: "/app?tab=settings", icon: Settings },
] as const;

const NAV_ITEMS = [
  { id: "feed", label: "Feed", href: "/app", icon: Compass },
  { id: "matches", label: "Matches", href: "/app?tab=matches", icon: Radio },
  { id: "leaderboard", label: "Leaderboard", href: "/app?tab=leaderboard", icon: Trophy },
  { id: "create", label: "Create", href: "/app?tab=create", icon: Flame },
  { id: "portfolio", label: "Portfolio", href: "/app?tab=portfolio", icon: Wallet },
  { id: "rewards", label: "Rewards", href: "/app?tab=rewards", icon: Award },
  { id: "settings", label: "Settings", href: "/app?tab=settings", icon: Settings },
] as const;

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab =
    pathname === "/app" ? searchParams.get("tab") || "feed" : "feed";

  const [dark, setDark] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingProfile, setOnboardingProfile] = useState<OnboardingProfile | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([
    {
      id: "al_live_1",
      type: "goal",
      title: "61' GOAL · ARS 2–1 FCB",
      body: "Bukayo Saka scores — Arsenal to advance jumped +15¢ to 63¢.",
      marketId: "mkt-world-ars-bay-ft",
      priority: "high",
      createdAt: new Date().toISOString(),
      read: false,
    },
    {
      id: "al_live_2",
      type: "forge_live",
      title: "Creator Market Trending",
      body: "@touchline's Champions League market just crossed $48k volume (0.1% rewards active).",
      marketId: "mkt-pmamm-ars-qf",
      priority: "normal",
      createdAt: new Date().toISOString(),
      read: false,
    },
  ]);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try {
      if (localStorage.getItem("sparta_sidebar_collapsed") === "1") setCollapsed(true);
      const savedUser = localStorage.getItem("sparta_privy_user_v2");
      if (savedUser) setUser(JSON.parse(savedUser));
      const savedOnb = localStorage.getItem("sparta_onboarding_v1");
      if (savedOnb) {
        setOnboardingProfile(JSON.parse(savedOnb));
      } else if (!localStorage.getItem("sparta_onboarding_dismissed")) {
        setTimeout(() => setOnboardingOpen(true), 950);
      }
    } catch {
      // ignore
    }
  }, []);

  // X-style: the phone header slides away while reading down and returns on any upward scroll.
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - lastY;
        if (y < 64) setChromeHidden(false);
        else if (dy > 6) setChromeHidden(true);
        else if (dy < -6) setChromeHidden(false);
        lastY = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-chrome-hidden", chromeHidden);
  }, [chromeHidden]);

  useEffect(() => {
    setDrawerOpen(false);
    setChromeHidden(false);
  }, [pathname, searchParams]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    applyTheme(next);
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("sparta_sidebar_collapsed", next ? "1" : "0");
    } catch {
      // ignore
    }
  };

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <div className="relative min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <AsciiMatrixTexture />
      <StardustBackdrop />

      {/* Phone header, X-style: avatar opens the account drawer, logo centred, settings on the right */}
      <header className="mobile-chrome-top fixed inset-x-0 top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="relative flex h-14 items-center justify-between px-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open account menu"
            aria-expanded={drawerOpen}
            className="rounded-full"
          >
            <PackAvatar packId={onboardingProfile?.avatarId || "av-1"} size={32} />
          </button>
          <Link href="/app" aria-label="SPARTA home" className="absolute left-1/2 -translate-x-1/2">
            <SpartaLogo size={28} showWordmark={false} className="dark:[&_img]:brightness-0 dark:[&_img]:invert" />
          </Link>
          <Link
            href="/app?tab=settings"
            prefetch
            aria-label="Settings"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink)] transition active:bg-[var(--surface-2)]"
          >
            <Settings className="h-5 w-5" strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      {/* Full-Screen Desktop Grid: Sticky Collapsible Left Sidebar + Swappable Center/Right Content */}
      <div className="mx-auto flex max-w-[1440px] items-start gap-6 px-3 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-4 sm:px-6 lg:py-5">
        {/* PERSISTENT LEFT SIDEBAR — Never unmounts on Post/Market navigation! */}
        <aside
          className={`sticky top-5 hidden h-[calc(100vh-2.5rem)] shrink-0 flex-col justify-between overflow-y-auto no-scrollbar transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
            collapsed ? "w-[68px] items-center" : "w-[244px]"
          }`}
        >
          {/* Top Brand + Nav Cluster */}
          <div className={`w-full ${collapsed ? "flex flex-col items-center gap-3" : "space-y-4"}`}>
            {/* Brand Row */}
            <div
              className={`flex w-full items-center ${
                collapsed ? "flex-col gap-2.5" : "justify-between px-1"
              }`}
            >
              <Link href="/" title="SPARTA Home" className="inline-flex items-center">
                <SpartaLogo size={collapsed ? 36 : 34} showWordmark={!collapsed} />
              </Link>
              <button
                onClick={toggleCollapsed}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                <Sidebar strokeWidth={1.75} className="h-[18px] w-[18px]" />
              </button>
            </div>

            {/* Primary Navigation */}
            <nav className={`w-full ${collapsed ? "flex flex-col items-center gap-2" : "space-y-1"}`}>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === "/app" && activeTab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch
                    title={collapsed ? item.label : undefined}
                    className={`flex items-center transition ${
                      collapsed
                        ? "h-11 w-11 justify-center rounded-2xl"
                        : "w-full gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold"
                    } ${
                      isActive
                        ? "gloss-card text-[var(--ink)]"
                        : "text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon
                      strokeWidth={isActive ? 2.15 : 1.75}
                      className={`h-[18px] w-[18px] shrink-0 ${
                        isActive
                          ? "text-[var(--accent)]"
                          : item.id === "create"
                            ? "text-[var(--gold)]"
                            : "text-[var(--muted)]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            {/* Primary Create CTA */}
            <Link
              href="/app?tab=create"
              prefetch
              title="Create Market · Earn 0.1%"
              className={`gloss-cta flex items-center justify-center font-bold transition ${
                collapsed
                  ? "h-11 w-11 rounded-2xl p-0"
                  : "w-full gap-2 rounded-2xl py-2.5 px-4 text-sm"
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Create · Earn 0.1%</span>}
            </Link>
          </div>

          {/* Bottom: notifications as a nav row, then one account card */}
          <div className={`w-full pt-4 ${collapsed ? "flex flex-col items-center gap-2" : "space-y-3"}`}>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
              title={collapsed ? "Notifications" : undefined}
              className={`relative flex items-center text-[var(--ink-2)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)] ${
                collapsed ? "h-11 w-11 justify-center rounded-2xl" : "w-full gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] font-semibold"
              }`}
            >
              <Bell strokeWidth={1.75} className="h-[18px] w-[18px] shrink-0 text-[var(--muted)]" />
              {!collapsed && <span className="flex-1 text-left">Notifications</span>}
              {unreadCount > 0 &&
                (collapsed ? (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border-2 border-[var(--bg)] bg-[var(--accent)]" />
                ) : (
                  <span className="min-w-5 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-center text-[11px] font-semibold leading-none text-white tabular-nums">
                    {unreadCount}
                  </span>
                ))}
            </button>

            {collapsed ? (
              <>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={dark ? "Use light theme" : "Use dark theme"}
                  title={dark ? "Light theme" : "Dark theme"}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                >
                  {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
                </button>
                <Link href="/app/profile" prefetch title="Your profile" className="rounded-full p-0.5 ring-1 ring-[var(--border)]">
                  <PackAvatar packId={onboardingProfile?.avatarId || "av-1"} size={34} />
                </Link>
              </>
            ) : (
              <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-1.5">
                <div className="flex items-center gap-1">
                  {user || onboardingProfile ? (
                    <Link
                      href="/app/profile"
                      prefetch
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl p-1.5 transition hover:bg-[var(--surface-2)]"
                    >
                      <PackAvatar packId={onboardingProfile?.avatarId || "av-1"} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-[var(--ink)]">
                          {user?.displayName || onboardingProfile?.handle}
                        </span>
                        <span className="block truncate text-[12px] text-[var(--muted)]">
                          @{user?.handle || onboardingProfile?.handle}
                        </span>
                      </span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOnboardingOpen(true)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl p-1.5 text-left transition hover:bg-[var(--surface-2)]"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                        <User className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-[var(--ink)]">Set up your profile</span>
                        <span className="block truncate text-[12px] text-[var(--muted)]">Takes 10 seconds</span>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    aria-label="Account and sign-in"
                    title="Account"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                  >
                    <Settings className="h-[17px] w-[17px]" />
                  </button>
                </div>

                <div className="mx-1.5 my-1 h-px bg-[var(--border)]" />

                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-[12px] text-[var(--muted)]">Balance</div>
                    <div className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-[15px] font-semibold text-[var(--ink)]">
                        {hideBalance ? "••••••" : "$1,240.50"}
                      </span>
                      {!hideBalance && <span className="text-[12px] font-medium text-[var(--yes-ink)]">+$142.80</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHideBalance(!hideBalance)}
                    aria-label={hideBalance ? "Show balance" : "Hide balance"}
                    aria-pressed={hideBalance}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
                  >
                    {hideBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>

                <div role="radiogroup" aria-label="Theme" className="mt-1 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-2)] p-1">
                  {([false, true] as const).map((isDark) => {
                    const active = dark === isDark;
                    return (
                      <button
                        key={String(isDark)}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => !active && toggleTheme()}
                        className={`flex h-8 items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium transition ${
                          active
                            ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                            : "text-[var(--muted)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                        {isDark ? "Dark" : "Light"}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* PARTIAL-RENDERED PAGE CONTENT (Feed, Post Detail, or Market Detail) */}
        <div className="relative z-10 min-w-0 flex-1">{children}</div>
      </div>

      {/* Floating Create button, where X puts compose: on the feed only, so it never covers a trade ticket */}
      {pathname === "/app" && activeTab === "feed" && (
      <Link
        href="/app?tab=create"
        prefetch
        onClick={() => playClickSound()}
        aria-label="Create a market"
        className={`fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-2)] text-white shadow-[0_8px_20px_-8px_rgba(15,23,42,0.55)] transition-[transform,opacity] duration-200 active:scale-95 lg:hidden ${
          chromeHidden ? "opacity-60" : ""
        }`}
      >
        <Plus className="h-6 w-6" strokeWidth={2.25} />
      </Link>
      )}

      {/* Phone tab bar: icons only, like X */}
      <nav
        aria-label="Main"
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden`}
      >
        <ul className="mx-auto grid h-14 max-w-md grid-cols-5 items-center">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active =
              item.id === "notifications" ? notificationsOpen : pathname === "/app" && activeTab === item.id;
            const iconEl = (
              <span className="relative">
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.75} />
                {item.id === "notifications" && unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[18px] rounded-full border-2 border-[var(--surface)] bg-[var(--accent-2)] px-1 text-center text-[10px] font-semibold leading-[14px] text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </span>
            );
            const cls = `flex h-14 w-full items-center justify-center transition active:opacity-60 ${
              active ? "text-[var(--ink)]" : "text-[var(--muted)]"
            }`;
            return (
              <li key={item.id}>
                {item.id === "notifications" ? (
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
                    className={cls}
                  >
                    {iconEl}
                  </button>
                ) : (
                  <Link
                    href={item.href}
                    prefetch
                    onClick={() => playClickSound()}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cls}
                  >
                    {iconEl}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Account drawer from the header avatar, like X's side menu */}
      <div
        className={`fixed inset-0 z-[60] lg:hidden ${drawerOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!drawerOpen}
      >
        <div
          onClick={() => setDrawerOpen(false)}
          className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${drawerOpen ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Account"
          className={`absolute inset-y-0 left-0 flex w-[min(300px,82vw)] flex-col bg-[var(--surface)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="px-5 pt-5">
            <div className="flex items-start justify-between">
              <Link href="/app/profile" prefetch>
                <PackAvatar packId={onboardingProfile?.avatarId || "av-1"} size={44} />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-[var(--muted)] active:bg-[var(--surface-2)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {user || onboardingProfile ? (
              <Link href="/app/profile" prefetch className="mt-3 block">
                <span className="block text-[17px] font-semibold text-[var(--ink)]">
                  {user?.displayName || onboardingProfile?.handle}
                </span>
                <span className="block text-[14px] text-[var(--muted)]">@{user?.handle || onboardingProfile?.handle}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setOnboardingOpen(true);
                }}
                className="mt-3 block text-left"
              >
                <span className="block text-[17px] font-semibold text-[var(--ink)]">Set up your profile</span>
                <span className="block text-[14px] text-[var(--muted)]">Takes 10 seconds</span>
              </button>
            )}

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
              <div className="tabular-nums">
                <div className="text-[12px] text-[var(--muted)]">Balance</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[17px] font-semibold text-[var(--ink)]">{hideBalance ? "••••••" : "$1,240.50"}</span>
                  {!hideBalance && <span className="text-[13px] font-medium text-[var(--yes-ink)]">+$142.80</span>}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHideBalance(!hideBalance)}
                aria-label={hideBalance ? "Show balance" : "Hide balance"}
                aria-pressed={hideBalance}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] active:bg-[var(--surface-3)]"
              >
                {hideBalance ? <Eye className="h-[18px] w-[18px]" /> : <EyeOff className="h-[18px] w-[18px]" />}
              </button>
            </div>
          </div>

          <nav className="mt-3 flex-1 overflow-y-auto px-2">
            {DRAWER_LINKS.map(({ label, href, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                prefetch
                className="flex items-center gap-4 rounded-xl px-3 py-3 text-[17px] font-semibold text-[var(--ink)] active:bg-[var(--surface-2)]"
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={1.75} />
                {label}
              </Link>
            ))}
          </nav>

          <div className="space-y-3 border-t border-[var(--border)] px-5 py-4">
            <PwaInstallPill />
            <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-2)] p-1">
              {([false, true] as const).map((isDark) => {
                const active = dark === isDark;
                return (
                  <button
                    key={String(isDark)}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => !active && toggleTheme()}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-[14px] font-medium transition ${
                      active ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                    {isDark ? "Dark" : "Light"}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Global Shell Modals */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={user}
        onSignIn={(u) => {
          setUser(u);
          try {
            localStorage.setItem("sparta_privy_user_v2", JSON.stringify(u));
          } catch {
            // ignore
          }
        }}
        onSignOut={() => {
          setUser(null);
          try {
            localStorage.removeItem("sparta_privy_user_v2");
          } catch {
            // ignore
          }
        }}
      />

      <NotificationsDrawer
        open={notificationsOpen}
        alerts={alerts}
        onClose={() => setNotificationsOpen(false)}
        onMarkAllRead={() => setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))}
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
          const signedIn = onboardedUser(profile);
          setUser(signedIn);
          try {
            localStorage.setItem("sparta_onboarding_v1", JSON.stringify(profile));
            localStorage.setItem("sparta_privy_user_v2", JSON.stringify(signedIn));
          } catch {
            // ignore
          }
          fetch("/api/profile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              handle: signedIn.handle,
              displayName: signedIn.handle,
              bio: `Trading ${profile.favoriteSports.join(", ")} live on SPARTA.`,
              favoriteSports: profile.favoriteSports,
            }),
          }).catch(() => {});
          window.dispatchEvent(new CustomEvent(ONBOARDED_EVENT, { detail: profile }));
        }}
      />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
