"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Flame,
  Lock,
  Moon,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { SpartaLogo } from "./SpartaLogo";
import { MonochromeTexture } from "./MonochromeTexture";
import { SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge, SportIllustration } from "./ClubBadge";
import { LIVE_SEASONS } from "@/lib/sports-assets";
import { YEAR_ROUND_SEASONS } from "@/lib/outcome-model";

export function LandingPage() {
  const [dark, setDark] = useState(false);
  const [calcVol, setCalcVol] = useState(350_000);
  const [demoFill, setDemoFill] = useState<string | null>(null);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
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

  const triggerDemoFill = (side: "YES" | "NO", price: number) => {
    setDemoFill(`Filled $25 USDC on ${side} @ ${price}¢ · Est. payout $${(25 / (price / 100)).toFixed(2)}`);
    setTimeout(() => setDemoFill(null), 3500);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Floating Ceramic Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <SpartaLogo size={36} subtitle="Social Sports Markets" />
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[var(--ink-2)] md:flex">
            <a href="#feed-preview" className="hover:text-[var(--ink)]">
              Social Feed
            </a>
            <a href="#creator-rewards" className="hover:text-[var(--ink)]">
              Creator Rewards
            </a>
            <a href="#venues" className="hover:text-[var(--ink)]">
              Venues
            </a>
            <Link href="/app?tab=brand" className="hover:text-[var(--ink)]">
              Brand Kit
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="gloss-card flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-2)] hover:text-[var(--ink)]"
              aria-label="Toggle light and dark mode"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/app"
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold"
            >
              Launch App
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section with Animated Monochrome Hue Texture */}
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <MonochromeTexture intensity={1.15} />

        <div className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <div className="gloss-card inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-2)]">
                <span className="live-dot h-2 w-2 rounded-full bg-[var(--yes)]" />
                Live on Solana · Powered by World
              </div>

              <h1 className="mt-6 text-5xl font-extrabold leading-[1.03] tracking-[-0.035em] text-[var(--ink)] sm:text-6xl lg:text-[68px]">
                Trade the game.
                <br />
                <span className="text-[var(--accent)]">Back your takes.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-2)] sm:text-lg">
                An X-style live sports feed where every match has instant 1-click predictions.
                Turn any hot take into a live market, tip sharp fans in{" "}
                <strong className="font-semibold text-[var(--ink)]">USDC</strong> or{" "}
                <strong className="font-semibold text-[var(--ink)]">SOL</strong>, and earn{" "}
                <strong className="font-semibold text-[var(--gold)]">0.1% creator rewards</strong>{" "}
                on every trade.
              </p>

              {/* Glossy CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/app"
                  className="gloss-cta inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
                >
                  Open Live Feed
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/app?tab=create"
                  className="gloss-card inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold text-[var(--ink)]"
                >
                  <Flame className="h-4 w-4 text-[var(--gold)]" />
                  Create a Market
                </Link>
              </div>

              {/* Token & Venue Trust Strip */}
              <div className="mt-8 flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <UsdcIcon size={18} /> USDC
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <SolIcon size={18} /> SOL
                </span>
                <span className="h-3.5 w-px bg-[var(--border-strong)]" />
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                  <WorldIcon size={15} className="text-[var(--yes)]" />
                  World Sports (Default)
                </span>
              </div>
            </div>

            {/* Right Interactive Glossy Feed Post Preview */}
            <div className="lg:col-span-5">
              <div className="gloss-card squircle-lg p-5">
                {/* Author Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-white shadow-sm">
                      MV
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)]">
                        Marcus Vance{" "}
                        <span className="font-medium text-[var(--muted)]">@touchline · 2m</span>
                      </div>
                      <div className="text-xs font-medium text-[var(--yes)]">
                        Backed YES @ 52¢
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--no-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--live)] tabular-nums">
                    ● LIVE 67&apos;
                  </span>
                </div>

                <p className="mt-3.5 text-sm leading-relaxed text-[var(--ink)]">
                  Saka&apos;s goal just broke Bayern&apos;s press wide open. Arsenal at 1.94 xG —
                  backing them to advance before the line hits 70¢.
                </p>

                {/* Embedded Interactive Market Pod */}
                <div className="gloss-surface squircle-md mt-3.5 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
                    <span>Champions League</span>
                    <span className="inline-flex items-center gap-1 text-[var(--ink-2)]">
                      <WorldIcon size={13} className="text-[var(--yes)]" /> World
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-base font-bold text-[var(--ink)] tabular-nums">
                    <ClubBadge code="ARS" size={30} />
                    <span className="rounded-lg bg-[var(--surface)] px-3 py-1 text-lg shadow-xs">
                      2 – 1
                    </span>
                    <ClubBadge code="FCB" size={30} />
                  </div>

                  <div className="mt-3 text-sm font-semibold text-[var(--ink)]">
                    Arsenal to advance to the quarter-final?
                  </div>

                  {/* 1-Click Demo Buttons */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => triggerDemoFill("YES", 63)}
                      className="gloss-pill-yes squircle-sm flex items-center justify-between px-3.5 py-2.5 text-sm font-bold tabular-nums"
                    >
                      <span>YES</span>
                      <span>63¢</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerDemoFill("NO", 37)}
                      className="gloss-pill-no squircle-sm flex items-center justify-between px-3.5 py-2.5 text-sm font-bold tabular-nums"
                    >
                      <span>NO</span>
                      <span>37¢</span>
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--muted)] tabular-nums">
                    <span>1-Click Stake: $25 USDC</span>
                    <span className="font-semibold text-[var(--gold)]">0.1% Creator Reward</span>
                  </div>
                </div>

                {demoFill && (
                  <div className="animate-fill-pop squircle-sm mt-3 flex items-center gap-2 bg-[var(--yes-soft)] px-3 py-2 text-xs font-semibold text-[var(--yes)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{demoFill}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Asymmetric Consumer Bento Section */}
      <section id="feed-preview" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
            Built for Match Day
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
            Social feed speed. Instant 1-click fills.
          </h2>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-12">
          {/* Large Left Feature Card */}
          <div className="gloss-card squircle-lg flex flex-col justify-between p-6 lg:col-span-7">
            <div>
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-2xl font-bold tracking-tight text-[var(--ink)]">
                Turn any hot take into a live market.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">
                See a bold prediction in the feed? Tap{" "}
                <strong className="font-semibold text-[var(--ink)]">Turn into a Market</strong> to
                launch it for the crowd in seconds. Fans bet in 1 click using USDC or SOL, and the
                creator automatically collects 0.1% of every trade.
              </p>
            </div>

            <div className="gloss-surface squircle-md mt-6 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
                <span>@chelsea_daily · Hot Take</span>
                <span className="inline-flex items-center gap-1 text-[var(--gold)]">
                  <Sparkles className="h-3.5 w-3.5" /> Suggested Market
                </span>
              </div>
              <p className="mt-2 text-sm font-medium text-[var(--ink)]">
                &ldquo;Cole Palmer scores a free kick in the second half AND Chelsea keep a clean
                sheet from here.&rdquo;
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <Link
                  href="/app?tab=create"
                  className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                >
                  <Flame className="h-3.5 w-3.5" />
                  Make This a Market · Earn 0.1%
                </Link>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                  <Coins className="h-3.5 w-3.5 text-[var(--gold)]" /> Tip in USDC or SOL
                </span>
              </div>
            </div>
          </div>

          {/* Right Stacked Column */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Creator Rewards Interactive Card */}
            <div id="creator-rewards" className="gloss-card squircle-lg p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--gold)]">
                  Creator Rewards · 0.1%
                </span>
                <span className="text-sm font-bold text-[var(--ink)] tabular-nums">
                  ${calcVol.toLocaleString()} vol
                </span>
              </div>
              <h3 className="mt-2 text-xl font-bold text-[var(--ink)]">
                Earn from the crowd you bring.
              </h3>
              <input
                type="range"
                min={10_000}
                max={2_000_000}
                step={10_000}
                value={calcVol}
                onChange={(e) => setCalcVol(Number(e.target.value))}
                className="mt-4 w-full accent-[var(--accent)]"
              />
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-xs text-[var(--muted)]">Estimated 30-day payout</span>
                <span className="text-2xl font-extrabold text-[var(--yes)] tabular-nums">
                  ${Math.round(calcVol * 0.001).toLocaleString()} USDC
                </span>
              </div>
            </div>

            {/* Venues Card */}
            <div id="venues" className="gloss-card squircle-lg p-6">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                Connected Sports Venues
              </span>
              <div className="mt-3 space-y-2.5">
                <div className="gloss-surface squircle-sm flex items-center justify-between px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <WorldIcon size={16} className="text-[var(--yes)]" />
                    World (Default Provider)
                  </span>
                  <span className="rounded-full bg-[var(--yes-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--yes)]">
                    LIVE
                  </span>
                </div>
                <div className="gloss-surface squircle-sm flex items-center justify-between px-3.5 py-2.5 opacity-75">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-2)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--muted)]" />
                    Polymarket
                  </span>
                  <span className="rounded-full bg-[var(--surface-3)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted)]">
                    Coming Soon
                  </span>
                </div>
                <div className="gloss-surface squircle-sm flex items-center justify-between px-3.5 py-2.5 opacity-75">
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ink-2)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--muted)]" />
                    Kalshi
                  </span>
                  <span className="rounded-full bg-[var(--surface-3)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--muted)]">
                    Coming Soon
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Top 5 Live Seasons Visual Strip */}
      <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
              Top 5 Sports · Live Seasons
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
              Every major season in one tap.
            </h2>
          </div>
          <Link href="/app" className="text-xs font-bold text-[var(--accent)] hover:underline">
            Browse all seasons →
          </Link>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {LIVE_SEASONS.map((s) => (
            <Link
              key={s.id}
              href="/app"
              className="squircle-md relative overflow-hidden p-4 text-white shadow-md transition hover:-translate-y-0.5"
              style={{
                background: `linear-gradient(135deg, ${s.accentFrom} 0%, ${s.accentTo} 100%)`,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold">
                  {s.sportLabel}
                </span>
                <SportIllustration sport={s.sport} size={28} className="text-white/40" />
              </div>
              <div className="mt-3 text-sm font-extrabold leading-tight">{s.title}</div>
              <div className="mt-1 text-[11px] text-white/75 tabular-nums">{s.volumeLabel}</div>
            </Link>
          ))}
        </div>
        {/* All-Year-Round Overlapping Seasons Thesis (Zero Off-Season) */}
        <div className="gloss-card squircle-lg mt-6 p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
                All-Year Thesis · 365 Days of Live Liquidity
              </span>
              <h3 className="mt-1 text-xl font-extrabold text-[var(--ink)]">
                Overlapping global seasons. Zero off-season drop-off.
              </h3>
            </div>
            <span className="text-xs font-semibold text-[var(--muted)]">
              Built-in Statistical Edge Signals so anyone can play without knowing the sport
            </span>
          </div>

          <div className="mt-5 space-y-2.5 overflow-x-auto">
            <div className="grid min-w-[540px] grid-cols-16 items-center gap-1 text-[10px] font-bold text-[var(--muted)]">
              <div className="col-span-4">Sport / Tour</div>
              {["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"].map((m, i) => (
                <div key={i} className="text-center">
                  {m}
                </div>
              ))}
            </div>
            {YEAR_ROUND_SEASONS.map((row) => (
              <div
                key={row.sport}
                className="grid min-w-[540px] grid-cols-16 items-center gap-1 text-xs"
              >
                <div className="col-span-4 font-bold text-[var(--ink)]">
                  {row.sport}{" "}
                  <span className="font-medium text-[var(--muted)]">({row.months})</span>
                </div>
                {row.active.map((on, idx) => (
                  <div
                    key={idx}
                    className="h-3 rounded-full"
                    style={{
                      backgroundColor: on ? row.color : "var(--surface-2)",
                      opacity: on ? 0.9 : 0.7,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Market Viability, SPARTA vs Fantasy Sports & Business Model */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Volume & Viability */}
          <div className="gloss-card squircle-lg p-6 lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--yes)]">
              Market Viability · 2026
            </span>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              Sports drives the prediction boom.
            </h3>
            <div className="mt-5 grid grid-cols-2 gap-3 tabular-nums">
              <div className="gloss-surface squircle-sm p-3.5">
                <div className="text-2xl font-extrabold text-[var(--ink)]">$147B</div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">
                  Monthly peak volume (Kalshi + Polymarket)
                </div>
              </div>
              <div className="gloss-surface squircle-sm p-3.5">
                <div className="text-2xl font-extrabold text-[var(--accent)]">~70%</div>
                <div className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">
                  Share driven by live sports markets
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--ink-2)]">
              <div className="flex justify-between">
                <span className="font-semibold text-[var(--ink)]">Taker Fee Split</span>
                <span className="font-bold tabular-nums">0.40% SPARTA · 0.10% Creator</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[var(--ink)]">Creator Market Boosts</span>
                <span className="font-bold">Promoted feed slots</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-[var(--ink)]">SPARTA Pro Feeds</span>
                <span className="font-bold text-[var(--gold)]">Live xG + Sharp Flow</span>
              </div>
            </div>
          </div>

          {/* SPARTA vs Fantasy Football / Fantasy Sports */}
          <div className="gloss-card squircle-lg p-6 lg:col-span-7">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--gold)]">
              Why SPARTA Wins
            </span>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
              Better than Fantasy Football &amp; DFS.
            </h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] text-[var(--muted)]">
                  <tr>
                    <th className="pb-2.5 font-bold">Experience</th>
                    <th className="pb-2.5 font-bold text-[var(--accent)]">SPARTA</th>
                    <th className="pb-2.5 font-bold">Fantasy Football / DFS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] font-medium">
                  <tr>
                    <td className="py-2.5 text-[var(--ink)]">Payout Speed</td>
                    <td className="py-2.5 font-bold text-[var(--yes)]">Instant at full-time</td>
                    <td className="py-2.5 text-[var(--muted)]">9-month season lockup</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--ink)]">Pricing</td>
                    <td className="py-2.5 font-bold text-[var(--ink)]">Transparent 1¢–99¢ odds</td>
                    <td className="py-2.5 text-[var(--muted)]">Hidden 10–15% house rake</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--ink)]">Creator / League Host</td>
                    <td className="py-2.5 font-bold text-[var(--gold)]">Earns 0.1% of volume</td>
                    <td className="py-2.5 text-[var(--muted)]">$0 to league admins</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--ink)]">Live In-Play Action</td>
                    <td className="py-2.5 font-bold text-[var(--ink)]">1-click bets every minute</td>
                    <td className="py-2.5 text-[var(--muted)]">Static lineups locked</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Final Glossy CTA Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-12 sm:flex-row sm:px-6">
          <div>
            <SpartaLogo size={34} subtitle="Trade the game." />
            <p className="mt-2 text-xs text-[var(--muted)]">
              Fast Solana settlement in USDC &amp; SOL · Powered by World &amp; Privy.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/app?tab=brand"
              className="gloss-card rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-2)]"
            >
              Brand Kit
            </Link>
            <Link
              href="/app"
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              Launch SPARTA App
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
