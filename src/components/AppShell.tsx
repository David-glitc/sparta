"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { Award, Bell, Compass, EyeOff, Flame, Moon, ChevronsLeft as PanelLeftClose, ChevronsRight as PanelLeftOpen, Plus, Radio, Settings, Sliders as SlidersHorizontal, Sun, Award as Trophy, User, CreditCard as Wallet, X } from "@/components/icons";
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
  const [mobileOrbOpen, setMobileOrbOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingProfile, setOnboardingProfile] = useState<OnboardingProfile | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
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

      {/* Mobile Floating Dynamic Islands (No Full-Width Top Bar — True Full-Screen PWA!) */}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-40 flex items-center justify-between lg:hidden">
        <Link
          href="/app"
          className="gloss-card pointer-events-auto inline-flex items-center rounded-full bg-[var(--surface)]/88 px-3 py-1.5 shadow-lg backdrop-blur-xl"
        >
          <SpartaLogo size={24} />
        </Link>

        <div className="gloss-card pointer-events-auto flex items-center gap-1 rounded-full bg-[var(--surface)]/88 p-1 shadow-lg backdrop-blur-xl">
          <PwaInstallPill compact />
          <button
            onClick={() => setNotificationsOpen(true)}
            className="relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)] transition hover:bg-[var(--surface-2)]"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--accent)]" />
            )}
          </button>
          <button
            onClick={toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)] transition hover:bg-[var(--surface-2)]"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <Link href="/app/profile" prefetch className="shrink-0 pl-0.5">
            <PackAvatar packId={onboardingProfile?.avatarId || "av-1"} size={28} />
          </Link>
        </div>
      </div>

      {/* Full-Screen Desktop Grid: Sticky Collapsible Left Sidebar + Swappable Center/Right Content */}
      <div className="mx-auto flex max-w-[1440px] items-start gap-6 px-3 pt-16 pb-4 sm:px-6 lg:py-5">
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
                className="gloss-surface flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ink-2)] transition hover:text-[var(--ink)]"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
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

          {/* Bottom Utility Cluster — Notifications, USD Balance, Theme, Profile */}
          <div
            className={`w-full pt-4 ${
              collapsed ? "flex flex-col items-center gap-2" : "space-y-2"
            }`}
          >
            {/* Notifications Button */}
            <button
              onClick={() => setNotificationsOpen(true)}
              title="Live Notifications"
              className={`gloss-surface relative flex items-center text-xs font-bold text-[var(--ink)] transition hover:text-[var(--accent)] ${
                collapsed
                  ? "h-11 w-11 justify-center rounded-2xl"
                  : "w-full justify-between rounded-2xl px-3.5 py-2.5"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                {!collapsed && <span>Notifications</span>}
              </span>
              {unreadCount > 0 && (
                <span
                  className={`rounded-full bg-[var(--live)] text-[10px] font-extrabold text-white tabular-nums ${
                    collapsed ? "absolute top-1.5 right-1.5 h-2.5 w-2.5 p-0 text-[0px]" : "px-1.5 py-0.5"
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Subtle Available USD Pill (Expanded) */}
            {!collapsed && (
              <div className="gloss-surface flex items-center justify-between rounded-2xl px-3.5 py-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Available USD
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-sm font-extrabold text-[var(--ink)]">
                      {hideBalance ? "••••••" : "$1,240.50"}
                    </span>
                    {!hideBalance && (
                      <span className="text-[10px] font-bold text-[var(--yes-ink)]">+$142.80</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHideBalance(!hideBalance)}
                  className="rounded-lg p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                  title="Toggle balance privacy"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Theme + Share Row */}
            <div className={`flex w-full ${collapsed ? "flex-col items-center gap-2" : "gap-2"}`}>
              <button
                onClick={toggleTheme}
                title={dark ? "Switch to Light Mode" : "Switch to Dark Mode"}
                className={`gloss-surface flex items-center justify-center text-xs font-bold text-[var(--ink-2)] hover:text-[var(--ink)] ${
                  collapsed ? "h-11 w-11 rounded-2xl" : "flex-1 gap-1.5 rounded-2xl py-2"
                }`}
              >
                {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {!collapsed && <span>{dark ? "Light" : "Dark"}</span>}
              </button>
              <Link
                href="/app/profile"
                prefetch
                title="My Profile & PnL Cards"
                className={`gloss-surface flex items-center justify-center text-xs font-bold text-[var(--ink-2)] hover:text-[var(--accent)] ${
                  collapsed ? "h-11 w-11 rounded-2xl" : "flex-1 gap-1.5 rounded-2xl py-2"
                }`}
              >
                <User className="h-4 w-4 text-[var(--accent)]" />
                {!collapsed && <span>My Profile</span>}
              </Link>
            </div>

            {/* Account / Avatar Button */}
            <button
              onClick={() => (onboardingProfile ? setAuthOpen(true) : setOnboardingOpen(true))}
              title={user ? `${user.displayName} (@${user.handle})` : "Setup avatar & account"}
              className={`gloss-card flex items-center text-left transition ${
                collapsed
                  ? "h-11 w-11 justify-center rounded-2xl p-0"
                  : "w-full justify-between rounded-2xl p-2.5"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <PackAvatar
                  packId={onboardingProfile?.avatarId || "av-1"}
                  size={collapsed ? 32 : 34}
                />
                {!collapsed && (
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[var(--ink)]">
                      {user
                        ? user.displayName
                        : onboardingProfile
                          ? `@${onboardingProfile.handle}`
                          : "Pick Avatar"}
                    </div>
                    <div className="truncate text-[10px] text-[var(--muted)]">
                      {user
                        ? `@${user.handle}`
                        : onboardingProfile
                          ? onboardingProfile.favoriteSports.slice(0, 2).join(" · ")
                          : "10s Setup · Avatar Pack"}
                    </div>
                  </div>
                )}
              </div>
              {!collapsed && (
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
              )}
            </button>
          </div>
        </aside>

        {/* PARTIAL-RENDERED PAGE CONTENT (Feed, Post Detail, or Market Detail) */}
        <div className="relative z-10 min-w-0 flex-1">{children}</div>
      </div>

      {/* Non-Generic Floating Right-Side 3-Orb Mobile Navigation */}
      <div className="fixed right-3.5 bottom-5 z-40 flex flex-col items-end gap-2.5 lg:hidden">
        {mobileOrbOpen && (
          <div className="gloss-card squircle-lg animate-fill-pop mb-1 w-48 space-y-1 p-2 shadow-2xl">
            {[
              { id: "feed", href: "/app", icon: Compass, label: "Feed" },
              { id: "matches", href: "/app?tab=matches", icon: Radio, label: "Matches" },
              { id: "leaderboard", href: "/app?tab=leaderboard", icon: Trophy, label: "Leaderboard" },
              { id: "portfolio", href: "/app?tab=portfolio", icon: Wallet, label: "Portfolio" },
              { id: "profile", href: "/app/profile", icon: User, label: "My Profile" },
              { id: "settings", href: "/app?tab=settings", icon: Settings, label: "Settings" },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                (item.id === "profile" && pathname === "/app/profile") ||
                (pathname === "/app" && activeTab === item.id);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch
                  onClick={() => {
                    playClickSound();
                    setMobileOrbOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--ink-2)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {/* Orb 1: Feed / Quick Home (Unified Monochrome Glass) */}
        <Link
          href="/app"
          prefetch
          onClick={() => playClickSound()}
          aria-label="Live Feed"
          className="gloss-card flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)]/92 text-[var(--ink)] shadow-lg backdrop-blur-xl"
        >
          <Compass className="h-4 w-4" />
        </Link>

        {/* Orb 2: Create Market Cobalt Accent Orb */}
        <Link
          href="/app?tab=create"
          prefetch
          onClick={() => playClickSound()}
          aria-label="Create Market"
          className="gloss-cta flex h-11 w-11 items-center justify-center rounded-full text-white shadow-xl"
        >
          <Plus className="h-5 w-5" />
        </Link>

        {/* Orb 3: Expandable Nav Menu Orb (Unified Monochrome Glass) */}
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setMobileOrbOpen(!mobileOrbOpen);
          }}
          aria-label="Toggle Navigation Menu"
          className="gloss-card flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)]/92 text-[var(--ink)] shadow-xl backdrop-blur-xl"
        >
          {mobileOrbOpen ? <X className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
        </button>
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
