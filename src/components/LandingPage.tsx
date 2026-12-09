"use client";

import { applyTheme } from "@/lib/theme";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Award, Check, ChevronLeft, ChevronRight, Flame, Moon, Shield as ShieldCheck, Star as Sparkles, Sun, TrendingUp, X, Zap } from "@/components/icons";
import { SpartaLogo } from "./SpartaLogo";
import { ScrollReveal, CountUpNumber } from "./ScrollReveal";
import {
  KalshiIcon,
  PolymarketIcon,
  SolIcon,
  UsdcIcon,
  WorldIcon,
  XLogoIcon,
} from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";

interface SportShowcaseCard {
  id: string;
  sport: string;
  league: string;
  image: string;
  matchup: string;
  homeCode: string;
  awayCode: string;
  athletes: string;
  question: string;
  yesCents: number;
  edgeLabel: string;
  volume: string;
  seasonWindow: string;
}

const SPORTS_SHOWCASE: [SportShowcaseCard, ...SportShowcaseCard[]] = [
  {
    id: "football",
    sport: "Football",
    league: "UEFA Champions League",
    image: "/sports/football.jpg",
    matchup: "ARS 2 – 1 FCB · 67'",
    homeCode: "ARS",
    awayCode: "FCB",
    athletes: "Bukayo Saka · Harry Kane",
    question: "Arsenal to advance to the Semi-Finals?",
    yesCents: 63,
    edgeLabel: "+5% Model Edge YES",
    volume: "$482k Vol",
    seasonWindow: "Aug – May",
  },
  {
    id: "basketball",
    sport: "Basketball",
    league: "NBA Primetime",
    image: "/sports/basketball.jpg",
    matchup: "BOS 98 – 94 LAL · Q4",
    homeCode: "BOS",
    awayCode: "LAL",
    athletes: "Jayson Tatum · LeBron James",
    question: "Celtics to win by 5+ points tonight?",
    yesCents: 58,
    edgeLabel: "+4% Model Edge YES",
    volume: "$319k Vol",
    seasonWindow: "Oct – Jun",
  },
  {
    id: "racing",
    sport: "Formula 1",
    league: "Night Street Circuit GP",
    image: "/sports/racing.jpg",
    matchup: "LAP 44 / 58 · LIVE",
    homeCode: "FER",
    awayCode: "RBR",
    athletes: "Lewis Hamilton · Max Verstappen",
    question: "Ferrari podium finish under the lights?",
    yesCents: 52,
    edgeLabel: "+7% Model Edge YES",
    volume: "$214k Vol",
    seasonWindow: "Mar – Dec",
  },
  {
    id: "tennis",
    sport: "ATP Tennis",
    league: "Masters 1000 Final",
    image: "/sports/tennis.jpg",
    matchup: "SET 2 · 4–3 SERVING",
    homeCode: "ALC",
    awayCode: "SIN",
    athletes: "Carlos Alcaraz · Jannik Sinner",
    question: "Alcaraz to win in straight sets?",
    yesCents: 67,
    edgeLabel: "+6% Model Edge YES",
    volume: "$188k Vol",
    seasonWindow: "Jan – Nov",
  },
  {
    id: "ufc",
    sport: "UFC / MMA",
    league: "Championship Main Event",
    image: "/sports/ufc.jpg",
    matchup: "ROUND 3 · MAIN EVENT",
    homeCode: "TOP",
    awayCode: "VOL",
    athletes: "Ilia Topuria · Title Bout",
    question: "Main event to end inside the distance?",
    yesCents: 71,
    edgeLabel: "+5% Model Edge YES",
    volume: "$276k Vol",
    seasonWindow: "Year-Round",
  },
];

const TICKER_ITEMS = [
  "● LIVE UCL · ARS 2–1 FCB · YES 63¢",
  "NBA · BOS vs LAL · YES 58¢",
  "F1 · FERRARI PODIUM · YES 52¢",
  "ATP · ALCARAZ vs SINNER · YES 67¢",
  "UFC MAIN EVENT · FINISH YES 71¢",
  "CREATOR REWARDS · 0.1% ON EVERY TRADE",
  "1-CLICK USDC & SOL · INSTANT FULL-TIME PAYOUT",
];

const YEAR_ROUND_MONTHS = [
  { sport: "Football", months: "Aug → May", coverage: "10 mo", color: "bg-blue-500" },
  { sport: "NBA Basketball", months: "Oct → Jun", coverage: "9 mo", color: "bg-indigo-500" },
  { sport: "ATP Tennis", months: "Jan → Nov", coverage: "11 mo", color: "bg-emerald-500" },
  { sport: "Formula 1", months: "Mar → Dec", coverage: "10 mo", color: "bg-rose-500" },
  { sport: "UFC & Boxing", months: "Jan → Dec", coverage: "12 mo", color: "bg-amber-500" },
];

export function LandingPage() {
  const [dark, setDark] = useState(false);
  const [heroMatchIdx, setHeroMatchIdx] = useState(0);
  const [heroSide, setHeroSide] = useState<"yes" | "no">("yes");
  const [heroStake, setHeroStake] = useState(50);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const carouselRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);

  const heroCard = SPORTS_SHOWCASE[heroMatchIdx] ?? SPORTS_SHOWCASE[0];
  const heroPrice = heroSide === "yes" ? heroCard.yesCents / 100 : (100 - heroCard.yesCents) / 100;
  const heroPayout = heroStake / Math.max(0.05, heroPrice);
  const heroProfit = Math.max(0, heroPayout - heroStake);

  const handleNewsletterSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: newsletterEmail, source: "landing" }),
      });
      if (!res.ok) throw new Error("invalid");
      setNewsletterStatus("done");
      setNewsletterEmail("");
    } catch {
      setNewsletterStatus("error");
    }
  };

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY || 0;
        if (heroImgRef.current) {
          const sc = 1.03 + Math.min(y * 0.00018, 0.08);
          const ty = Math.min(y * 0.06, 28);
          heroImgRef.current.style.transform = `translate3d(0,${ty.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    applyTheme(next);
  };

  const scrollCarousel = (dir: -1 | 1) => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 420, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Floating Sticky Top Navbar — Full Branding in Light & Dark Mode */}
      <header className="sticky top-0 z-50 bg-[var(--bg)]/80 shadow-[0_1px_0_var(--border)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center">
            <SpartaLogo size={34} />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-bold text-[var(--ink-2)] md:flex">
            <a href="#sports" className="transition hover:text-[var(--ink)]">
              Live Sports
            </a>
            <a href="#how" className="transition hover:text-[var(--ink)]">
              How It Works
            </a>
            <a href="#seasons" className="transition hover:text-[var(--ink)]">
              Year-Round
            </a>
            <a href="#compare" className="transition hover:text-[var(--ink)]">
              vs Fantasy
            </a>
            <Link href="/deck" className="transition hover:text-[var(--ink)]">
              Pitch Deck
            </Link>
            <Link href="/whitepaper" className="transition hover:text-[var(--ink)]">
              Whitepaper
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="gloss-card flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-2)] hover:text-[var(--ink)]"
              aria-label="Toggle Light/Dark Mode"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/app"
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold sm:px-5 sm:text-sm"
            >
              Launch App
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* SECTION 1: CRISP ADAPTIVE LIGHT & DARK EDITORIAL HERO (ZERO SLOP) */}
      <section className="relative flex min-h-[88vh] items-center overflow-hidden bg-[var(--bg)]">
        {/* Clean architectural studio lighting — bright alabaster in Light Mode, deep obsidian in Dark Mode */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.045] dark:opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(var(--ink) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="pointer-events-none absolute -top-32 right-1/4 h-[460px] w-[460px] rounded-full bg-[var(--accent)]/12 blur-[120px] dark:bg-blue-600/20 animate-spotlight" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          {/* Left Hero Copy — Pure Editorial Restraint (Zero Slop Chips) */}
          <div className="lg:col-span-6">
            <h1 className="text-4xl leading-[1.03] font-extrabold tracking-[-0.035em] text-[var(--ink)] sm:text-6xl lg:text-[70px]">
              Trade the game.
              <br />
              <span className="text-[var(--accent)]">Back your takes.</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-[var(--ink-2)] sm:text-lg">
              The live sports feed where scores, takes, and instant markets are the exact same
              object. Trade in 1 click with USDC or SOL and earn{" "}
              <strong className="font-extrabold text-[var(--ink)]">0.1%</strong> on every market you
              spark.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/app"
                prefetch
                className="gloss-cta inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-extrabold sm:text-base"
              >
                Enter Live Feed
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#sports"
                className="gloss-card inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-bold text-[var(--ink)] transition hover:text-[var(--accent)] sm:text-base"
              >
                Explore 5 Sports
              </a>
            </div>

            <div className="mt-7 flex items-center gap-3 text-xs font-semibold text-[var(--muted)]">
              <span className="inline-flex items-center gap-2">
                Powered by <WorldIcon size={15} />
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1.5">
                <UsdcIcon size={14} /> <SolIcon size={14} /> Solana
              </span>
            </div>
          </div>

          {/* Right Playable Stadium Match-Day Simulator (Creative, Interactive, Non-Generic) */}
          <div className="lg:col-span-6">
            <div className="gloss-card squircle-lg overflow-hidden p-3 sm:p-4">
              {/* Interactive Sport Switcher Tabs */}
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1">
                  {SPORTS_SHOWCASE.slice(0, 3).map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => { setHeroMatchIdx(idx); }}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${
                        heroMatchIdx === idx
                          ? "bg-[var(--ink)] text-[var(--bg)] shadow-xs"
                          : "text-[var(--muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {s.sport}
                    </button>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[var(--live)] tabular-nums">
                  <span className="live-dot h-2 w-2 rounded-full bg-[var(--live)]" />
                  LIVE DEMO
                </span>
              </div>

              {/* Framed Stadium Visual with Live Scoreboard + Mini Odds Curve */}
              <div className="relative h-52 overflow-hidden rounded-[20px] border border-[var(--border)] sm:h-60">
                <img
                  ref={heroImgRef}
                  src={heroCard.image}
                  alt={heroCard.league}
                  className="h-full w-full object-cover transition-all duration-500 will-change-transform"
                  style={{ transform: "translate3d(0,0,0) scale(1.03)" }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060912]/95 via-[#060912]/35 to-transparent" />

                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-md tabular-nums">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-rose-400" />
                  {heroCard.league} · {heroCard.matchup}
                </div>

                {/* Live Dual-Line Sparkline Overlay inside Stadium Frame */}
                <svg
                  viewBox="0 0 260 54"
                  className="pointer-events-none absolute right-3 bottom-14 h-12 w-36 opacity-90 sm:w-44"
                >
                  <path
                    d={
                      heroMatchIdx === 0
                        ? "M 4 38 C 44 34, 72 26, 112 29 C 154 32, 194 14, 256 12"
                        : heroMatchIdx === 1
                          ? "M 4 32 C 48 39, 92 22, 140 24 C 184 26, 218 18, 256 16"
                          : "M 4 28 C 52 20, 96 36, 148 30 C 194 24, 224 22, 256 20"
                    }
                    fill="none"
                    stroke="#10D87E"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <path
                    d={
                      heroMatchIdx === 0
                        ? "M 4 16 C 44 20, 72 28, 112 25 C 154 22, 194 40, 256 42"
                        : heroMatchIdx === 1
                          ? "M 4 22 C 48 15, 92 32, 140 30 C 184 28, 218 36, 256 38"
                          : "M 4 26 C 52 34, 96 18, 148 24 C 194 30, 224 32, 256 34"
                    }
                    fill="none"
                    stroke="#FF5A52"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeOpacity="0.85"
                  />
                  <circle cx="256" cy={heroMatchIdx === 0 ? 12 : heroMatchIdx === 1 ? 16 : 20} r="3.5" fill="#10D87E" />
                </svg>

                <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white/70">{heroCard.athletes}</div>
                    <div className="truncate text-sm font-extrabold sm:text-base">{heroCard.question}</div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-extrabold backdrop-blur-md tabular-nums">
                    {heroCard.volume}
                  </span>
                </div>
              </div>

              {/* Interactive Playable Ticket Simulator */}
              <div className="p-2.5 pt-3.5 sm:p-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => { setHeroSide("yes"); }}
                    className={`squircle-sm flex items-center justify-between border px-3.5 py-2.5 text-sm font-extrabold tabular-nums transition ${
                      heroSide === "yes"
                        ? "border-[var(--yes)] bg-[var(--yes)] text-white shadow-md"
                        : "border-[var(--yes)]/30 bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5" /> YES
                    </span>
                    <span className="text-base">{heroCard.yesCents}¢</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setHeroSide("no"); }}
                    className={`squircle-sm flex items-center justify-between border px-3.5 py-2.5 text-sm font-extrabold tabular-nums transition ${
                      heroSide === "no"
                        ? "border-[var(--no)] bg-[var(--no)] text-white shadow-md"
                        : "border-[var(--no)]/30 bg-[var(--no-soft)] text-[var(--no-ink)]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5" /> NO
                    </span>
                    <span className="text-base">{100 - heroCard.yesCents}¢</span>
                  </button>
                </div>

                {/* Live Stake + Instant Payout Calculator */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
                  <div className="flex items-center gap-1">
                    {[25, 50, 100].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => { setHeroStake(amt); }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums transition ${
                          heroStake === amt
                            ? "bg-[var(--ink)] text-[var(--bg)]"
                            : "text-[var(--muted)] hover:text-[var(--ink)]"
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-[10px] font-bold uppercase text-[var(--muted)]">
                      Instant Payout
                    </div>
                    <div className="text-sm font-extrabold text-[var(--yes-ink)]">
                      ${heroPayout.toFixed(2)}{" "}
                      <span className="text-[11px] opacity-80">(+${heroProfit.toFixed(2)})</span>
                    </div>
                  </div>
                </div>

                <Link
                  href="/app"
                  prefetch
                  className="gloss-cta mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-extrabold sm:text-sm"
                >
                  Back {heroSide.toUpperCase()} for ${heroStake} in Live Feed
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE MARQUEE TICKER */}
      <div className="overflow-hidden border-y border-[var(--border)] bg-[var(--surface)] py-3">
        <div className="animate-marquee flex w-max gap-8 whitespace-nowrap text-xs font-extrabold tracking-wide text-[var(--ink-2)] tabular-nums">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-3">
              <span>{item}</span>
              <span className="text-[var(--accent)]">·</span>
            </span>
          ))}
        </div>
      </div>

      {/* SECTION 2: FULL-SCREEN EDITORIAL SPORTS & ATHLETE CAROUSEL */}
      <section id="sports" className="relative flex min-h-[88vh] items-center py-20 sm:py-28">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
                  <Sparkles className="h-3.5 w-3.5" /> Top 5 Global Sports
                </span>
                <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
                  Every arena. Every night.
                </h2>
                <p className="mt-2 max-w-xl text-sm text-[var(--muted)] sm:text-base">
                  Football, NBA Basketball, Formula 1 Racing, ATP Tennis, and UFC — live scores,
                  athlete storylines, and 1-click markets unified in one feed.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { scrollCarousel(-1); }}
                  className="gloss-card flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink)] hover:text-[var(--accent)]"
                  aria-label="Scroll sports left"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  onClick={() => { scrollCarousel(1); }}
                  className="gloss-card flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink)] hover:text-[var(--accent)]"
                  aria-label="Scroll sports right"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </ScrollReveal>

          <div
            ref={carouselRef}
            className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4"
          >
            {SPORTS_SHOWCASE.map((card) => (
              <Link
                key={card.id}
                href="/app"
                className="group squircle-lg relative h-[440px] w-[320px] shrink-0 snap-start overflow-hidden bg-[#080B14] shadow-xl sm:w-[390px]"
              >
                <img
                  src={card.image}
                  alt={card.sport}
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-108"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#05070D] via-[#05070D]/45 to-black/20" />

                <div className="relative flex h-full flex-col justify-between p-6 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-md">
                      {card.sport} · {card.seasonWindow}
                    </span>
                    <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-bold text-blue-300 backdrop-blur-md tabular-nums">
                      {card.volume}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                      <ClubBadge code={card.homeCode} size={20} className="[&_span]:text-white" />
                      <ClubBadge code={card.awayCode} size={20} className="[&_span]:text-white" />
                      <span className="tabular-nums">{card.matchup}</span>
                    </div>
                    <div className="mt-2 text-xs font-semibold text-blue-300">{card.athletes}</div>
                    <h3 className="mt-1.5 text-xl leading-snug font-extrabold text-white">
                      {card.question}
                    </h3>

                    <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur-md">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                          {card.edgeLabel}
                        </div>
                        <div className="text-lg font-extrabold text-emerald-300 tabular-nums">
                          YES {card.yesCents}¢
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition group-hover:bg-blue-500 group-hover:text-white">
                        Trade
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: RAINMAKER-INSPIRED ZERO-FRICTION BENTO */}
      <section id="how" className="flex min-h-[78vh] items-center py-20 sm:py-28">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          <ScrollReveal>
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Built for Match-Day Velocity
              </span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
                Zero spreadsheets. Pure instinct.
              </h2>
            </div>
          </ScrollReveal>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            <ScrollReveal delayMs={60}>
              <div className="gloss-card squircle-lg h-full p-7 transition duration-300 hover:-translate-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--yes-soft)] text-[var(--yes-ink)]">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-extrabold text-[var(--ink)]">
                1-Click USDC &amp; SOL Fills
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted)]">
                Tap YES or NO straight inside the social feed. Instant execution powered by
                World.xyz with Polymarket and Kalshi routing next.
              </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={150}>
              <div className="gloss-card squircle-lg h-full p-7 transition duration-300 hover:-translate-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-extrabold text-[var(--ink)]">
                Statistical Outcome Bias
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted)]">
                Don&apos;t know every lineup? Every market ships with a live historical model rating
                and crowd-edge signal so anyone can trade pure speculation cleanly.
              </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={240}>
              <div className="gloss-card squircle-lg h-full p-7 transition duration-300 hover:-translate-y-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--gold)]">
                <Flame className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-xl font-extrabold text-[var(--ink)]">
                Hot Take → 0.1% Forever
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--muted)]">
                Turn any group-chat prediction into a live tradeable market in 3 quick steps and
                collect 0.1% creator rewards on every dollar traded.
              </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* SECTION 4: ALL-YEAR-ROUND 12-MONTH THESIS & $147B WAVE */}
      <section id="seasons" className="py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12">
          <div className="gloss-card squircle-lg p-7 sm:p-9 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--yes-soft)] px-3 py-1 text-xs font-bold text-[var(--yes-ink)]">
              Zero Off-Season Thesis
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              365 days of overlapping sports liquidity.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              Single-sport apps die in the summer. SPARTA overlaps the top 5 global calendars so
              live matches and high-volume markets never go quiet.
            </p>

            <div className="mt-6 space-y-3">
              {YEAR_ROUND_MONTHS.map((row) => (
                <div
                  key={row.sport}
                  className="gloss-surface squircle-sm flex items-center justify-between px-4 py-3 text-xs font-bold"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
                    <span className="text-[var(--ink)]">{row.sport}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-[var(--muted)]">{row.months}</span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--ink)]">
                      {row.coverage}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="gloss-card squircle-lg flex flex-col justify-between p-7 sm:p-9 lg:col-span-5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                Market Viability · 2026
              </span>
              <div className="mt-4 text-5xl font-extrabold tracking-tight text-[var(--ink)] tabular-nums sm:text-6xl">
                <CountUpNumber target={147} prefix="$" suffix="B" />
                <span className="text-xl font-bold text-[var(--muted)]">/mo</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                Global prediction market volume surged 9× in 24 months — and{" "}
                <strong className="text-[var(--ink)]">~70%</strong> of all retail activity is live
                sports.
              </p>
            </div>

            <div className="mt-8 space-y-3">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-[var(--ink)]">Live Sports Share</span>
                <span className="text-[var(--yes-ink)] tabular-nums">70%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-blue-600 to-emerald-500" />
              </div>
              <div className="flex items-center gap-2 pt-2 text-xs font-semibold text-[var(--muted)]">
                <ShieldCheck className="h-4 w-4 text-[var(--yes-ink)]" />
                Verified official league oracles · Winnings stay private by default
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: SPARTA VS FANTASY FOOTBALL */}
      <section id="compare" className="py-20 sm:py-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              Why Fans Switch
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
              Fantasy locks you in. SPARTA pays at full-time.
            </h2>
          </div>

          <div className="gloss-card squircle-lg mt-10 overflow-hidden">
            <div className="grid grid-cols-12 bg-[var(--surface-2)] px-5 py-4 text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
              <div className="col-span-4">Feature</div>
              <div className="col-span-4 text-[var(--accent)]">SPARTA</div>
              <div className="col-span-4">Fantasy / DFS</div>
            </div>
            {[
              ["Payout Speed", "Instant at full-time whistle", "Locked for 9-month season"],
              ["Pricing & Odds", "1¢–99¢ transparent crowd odds", "10%–15% hidden house rake"],
              ["Creator / Host Cut", "0.1% creator rewards forever", "$0 paid to league hosts"],
              ["Privacy", "Back calls publicly, hide P&L", "Public entry fees & slips"],
            ].map(([feat, sparta, fantasy]) => (
              <div
                key={feat}
                className="grid grid-cols-12 items-center border-t border-[var(--border)] px-5 py-4 text-xs sm:text-sm"
              >
                <div className="col-span-4 font-bold text-[var(--ink)]">{feat}</div>
                <div className="col-span-4 flex items-center gap-1.5 font-bold text-[var(--yes-ink)]">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{sparta}</span>
                </div>
                <div className="col-span-4 flex items-center gap-1.5 text-[var(--muted)]">
                  <X className="h-4 w-4 shrink-0 text-[var(--no-ink)]" />
                  <span>{fantasy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 5A: HALF-VEILED SPARTA MICRO-ECONOMICS & $SPRT FLYWHEEL TEASER (Landing Only) */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal>
            <div className="squircle-lg relative overflow-hidden bg-[#060912] p-7 text-white shadow-2xl ring-1 ring-white/10 sm:p-12">
              {/* Subtle obsidian cobalt aura */}
              <div className="pointer-events-none absolute -top-28 right-1/4 h-80 w-80 rounded-full bg-blue-600/20 blur-[110px] animate-spotlight" />

              <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-blue-400">
                    <span>SPARTA Micro-Economics</span>
                    <span className="text-white/30">·</span>
                    <span className="text-slate-400">Coming Soon</span>
                  </div>

                  <h2 className="mt-4 text-3xl leading-[1.08] font-extrabold tracking-tight text-white sm:text-5xl">
                    Built to align the crowd,
                    <br />
                    <span className="text-slate-400">the creators, and the treasury.</span>
                  </h2>

                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                    Every match-day trade powers a unified protocol flywheel — routing sustainable
                    fee sharing, community treasury depth, and on-chain governance back to the fans
                    and market creators who bring the volume.
                  </p>

                  <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Fee Sharing", "Volume-backed"],
                      ["Treasury", "Protocol-owned"],
                      ["Governance", "Market curation"],
                      ["Flywheel", "0.1% creator loop"],
                    ].map(([title, sub]) => (
                      <div
                        key={title}
                        className="rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.07]"
                      >
                        <div className="text-xs font-extrabold text-white">{title}</div>
                        <div className="mt-0.5 text-[11px] font-medium text-slate-400">{sub}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Half-Veiled Frosted-Glass Ticker Teaser ($SPRT partially obscured!) */}
                <div className="lg:col-span-5">
                  <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-8 ring-1 ring-white/10">
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                      Native Protocol Asset · Redacted Preview
                    </div>

                    <div className="relative mt-5 flex items-center justify-center py-6 select-none">
                      <span className="text-6xl font-extrabold tracking-tight text-white sm:text-7xl">
                        $SPRT
                      </span>
                      {/* Diagonal half-covering frosted veil obscuring the right half of the ticker */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 right-0 w-[56%] bg-gradient-to-r from-[#070B16]/55 via-[#070B16]/90 to-[#060912] backdrop-blur-md"
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] font-bold text-slate-400">
                      <span>Solana Native · Coming Soon</span>
                      <span className="text-blue-400">Full Economics TBA</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 5B: MATCH-DAY EDGE NEWSLETTER SUBSCRIPTION */}
      <section className="pb-20 sm:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="gloss-card squircle-lg p-7 text-center sm:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" /> Match-Day Edge Brief
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              Get 3 sharp sports signals every weekend.
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--muted)]">
              Historical outcome ratings, early venue launches, and top creator markets — straight
              to your inbox. Zero spam.
            </p>
            <form
              onSubmit={handleNewsletterSubmit}
              className="mx-auto mt-6 flex max-w-md flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  if (newsletterStatus !== "idle") setNewsletterStatus("idle");
                }}
                placeholder="you@domain.com"
                className="squircle-sm flex-1 bg-[var(--surface-2)] px-4 py-3 text-sm font-medium text-[var(--ink)] outline-none ring-1 ring-transparent focus:ring-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={newsletterStatus === "sending"}
                className="gloss-cta rounded-full px-6 py-3 text-sm font-extrabold disabled:opacity-50"
              >
                {newsletterStatus === "sending"
                  ? "Joining..."
                  : newsletterStatus === "done"
                    ? "Subscribed ✓"
                    : "Subscribe"}
              </button>
            </form>
            {newsletterStatus === "done" && (
              <p className="mt-3 text-xs font-bold text-[var(--yes-ink)]">
                You&apos;re in — watch your inbox before the next match day.
              </p>
            )}
            {newsletterStatus === "error" && (
              <p className="mt-3 text-xs font-bold text-[var(--no-ink)]">
                Please enter a valid email address.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 6: MASSIVE FULL-SCREEN ANIMATED ARCHITECTURAL FOOTER */}
      <footer className="relative flex min-h-[82vh] flex-col justify-between overflow-hidden bg-[#04060B] px-4 pt-20 pb-10 text-white sm:px-6">
        {/* Animated Cobalt Spotlight + Subtle Stadium Grid */}
        <div className="pointer-events-none absolute -top-32 left-1/3 h-[540px] w-[540px] rounded-full bg-blue-600/22 blur-[140px] animate-spotlight" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(96,165,250,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(96,165,250,0.5) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl">
          {/* Top Callout */}
          <div className="flex flex-col items-start justify-between gap-8 border-b border-white/10 pb-14 lg:flex-row lg:items-end">
            <div>
              <SpartaLogo size={42} variant="mono-light" />
              <h2 className="mt-6 max-w-2xl text-4xl leading-[1.06] font-extrabold tracking-tight text-white sm:text-6xl">
                Ready for kick-off?
                <br />
                <span className="text-blue-400">Put conviction behind every take.</span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/app"
                className="gloss-cta inline-flex items-center gap-2 rounded-full px-8 py-4 text-sm font-extrabold sm:text-base"
              >
                Launch Live Feed
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/app?tab=leaderboard"
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-6 py-4 text-sm font-bold text-white ring-1 ring-white/15 transition hover:bg-white/20"
              >
                <Award className="h-4 w-4 text-amber-300" />
                Top Creators
              </Link>
            </div>
          </div>

          {/* 4-Column Footer Navigation */}
          <div className="grid grid-cols-2 gap-8 py-12 text-sm sm:grid-cols-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Product
              </div>
              <ul className="mt-4 space-y-2.5 text-slate-300">
                <li>
                  <Link href="/app" className="hover:text-white">
                    Live Social Feed
                  </Link>
                </li>
                <li>
                  <Link href="/app" className="hover:text-white">
                    Create Market (0.1%)
                  </Link>
                </li>
                <li>
                  <Link href="/app?tab=leaderboard" className="hover:text-white">
                    Creator Profiles
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Top 5 Sports
              </div>
              <ul className="mt-4 space-y-2.5 text-slate-300">
                <li>Football (UCL · EPL)</li>
                <li>NBA Basketball</li>
                <li>Formula 1 Racing</li>
                <li>ATP Tennis &amp; UFC</li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Venues &amp; Rails
              </div>
              <ul className="mt-4 space-y-2.5 text-slate-300">
                <li className="inline-flex items-center gap-2">
                  <WorldIcon size={16} /> World.xyz (Live)
                </li>
                <li className="inline-flex items-center gap-2 text-slate-400">
                  <PolymarketIcon size={16} /> Polymarket (Soon)
                </li>
                <li className="inline-flex items-center gap-2 text-slate-400">
                  <KalshiIcon size={16} /> Kalshi (Soon)
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Community
              </div>
              <ul className="mt-4 space-y-2.5 text-slate-300">
                <li>
                  <a
                    href="https://x.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 hover:text-white"
                  >
                    <XLogoIcon size={14} /> Follow on X
                  </a>
                </li>
                <li>
                  <a
                    href="https://sparta.kierkegaard.space"
                    className="hover:text-white"
                  >
                    sparta.kierkegaard.space
                  </a>
                </li>
                <li>
                  <Link href="/deck" className="hover:text-white">
                    Pitch Deck
                  </Link>
                </li>
                <li>
                  <Link href="/whitepaper" className="hover:text-white">
                    PM-AMM Whitepaper
                  </Link>
                </li>
                <li className="text-slate-500">
                  $SP<span className="blur-[3px] select-none">RT</span> Economics · Coming Soon
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Giant Architectural SPΛRTΛ Display Wordmark */}
        <div className="relative z-10 mx-auto mt-6 w-full max-w-7xl">
          <div className="flex justify-center opacity-15 transition duration-500 hover:opacity-30">
            <img
              src="/brand/4-wordmark-only.png"
              alt="SPARTA"
              className="w-full max-w-5xl object-contain select-none"
            />
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500">
            <span>© 2026 SPARTA. Trade the game. Back your takes.</span>
            <span className="inline-flex items-center gap-2">
              <UsdcIcon size={14} /> <SolIcon size={14} /> Built for Solana Sports Markets
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
