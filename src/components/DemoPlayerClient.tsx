"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Download,
  Pause,
  Play,
  Radio,
  Share2,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from "@/components/icons";
import { SpartaLogo } from "@/components/SpartaLogo";

interface DemoChapter {
  id: string;
  startSec: number;
  endSec: number;
  timeLabel: string;
  title: string;
  tag: string;
  summary: string;
  transcript: string;
  routeHref?: string;
  routeLabel?: string;
}

const DEMO_CHAPTERS: DemoChapter[] = [
  {
    id: "opener",
    startSec: 0,
    endSec: 8,
    timeLabel: "0:00",
    title: "SPARTA — Trade the Game",
    tag: "Overview",
    summary: "Social sports prediction markets live on Solana Devnet.",
    transcript:
      "SPARTA brings live sports media, real-time debate, and instant on-chain prediction markets into one venue on Solana Devnet — launching with 25 live on-chain markets, $112.5k verified volume, and 100 confirmed Devnet transactions.",
    routeHref: "/app",
    routeLabel: "Open Live App",
  },
  {
    id: "feed",
    startSec: 8,
    endSec: 26,
    timeLabel: "0:08",
    title: "5-Network Live Sports Wire & Social Feed",
    tag: "News-to-Market",
    summary: "Parallel breaking coverage from BBC Sport, Sky Sports, ESPN, The Guardian & CBS Sports.",
    transcript:
      "The SPARTA feed aggregates breaking sports stories across five major global outlets with sub-second SWR edge propagation and live auto-refresh. Every headline is automatically matched by entity to live markets — or lets any fan spin up a new market from a breaking story in one click.",
    routeHref: "/app",
    routeLabel: "Explore Feed",
  },
  {
    id: "livenow",
    startSec: 26,
    endSec: 42,
    timeLabel: "0:26",
    title: "Live Now & Authentic Club Crests",
    tag: "Live Events",
    summary: "Sport filters, authentic club crests, and 1-click Yes/No trading pills.",
    transcript:
      "In Live Now, fans filter across Football, Basketball, Tennis, Formula 1, and Combat Sports with authentic club badges, live scoreboards, and inline 1-click Yes/No trade tickets directly alongside live fixtures.",
    routeHref: "/app?tab=matches",
    routeLabel: "View Live Now",
  },
  {
    id: "market-order",
    startSec: 42,
    endSec: 64,
    timeLabel: "0:42",
    title: "Filling an Order & Full-Width Match Centre",
    tag: "Trading & Data",
    summary: "Live probability chart, instant payout calculation, Match Momentum & Tactics.",
    transcript:
      "Opening any clean semantic market URL shows live probability movement, instant share and payout quotes as you adjust your stake ($25 to $50), and a full-width Match Centre featuring fair-probability forecasts, match momentum, and tactical game plans.",
    routeHref: "/app/market/charles-leclerc-to-finish-ahead-of-lewis-ham-287",
    routeLabel: "Open Featured Market",
  },
  {
    id: "create-market",
    startSec: 64,
    endSec: 78,
    timeLabel: "1:04",
    title: "Create Market & Creator Fee Share",
    tag: "Creator Markets",
    summary: "Verified oracle adapters, settlement windows, and 0.10% creator fee sharing.",
    transcript:
      "Anyone can launch a verifiable sports market in seconds by choosing a verified oracle adapter, setting a settlement window, and sharing a referral link — earning a 0.10% creator fee share on all market volume.",
    routeHref: "/app?tab=create",
    routeLabel: "Create a Market",
  },
  {
    id: "portfolio",
    startSec: 78,
    endSec: 92,
    timeLabel: "1:18",
    title: "Portfolio, Wallet & Solana Devnet Proof",
    tag: "On-Chain State",
    summary: "Live Devnet SOL & SPARTA USDC balances, positions, streaks, and CoinGecko telemetry.",
    transcript:
      "Traders track live Solana Devnet SOL and SPARTA SPL USDC balances, active positions, order receipts, daily streaks, and CoinGecko-powered sports fan token and collateral pricing from one unified portfolio view.",
    routeHref: "/app?tab=portfolio",
    routeLabel: "View Portfolio",
  },
  {
    id: "settings-mcp",
    startSec: 92,
    endSec: 112,
    timeLabel: "1:32",
    title: "Identity Settings & 13-Tool AI Agent MCP Server",
    tag: "AI Agents",
    summary: "In-app MCP setup guide, agent identity registration, and human-in-the-loop order approvals.",
    transcript:
      "Under Settings, users manage X/email visibility and connect Claude, Cursor, or custom AI agents directly to SPARTA's live 13-tool Streamable HTTP MCP server. Agents register identity, inspect full market context, and stage limit orders that require explicit human approval before execution.",
    routeHref: "/app?tab=settings",
    routeLabel: "Open MCP Setup",
  },
  {
    id: "outro",
    startSec: 112,
    endSec: 122,
    timeLabel: "1:52",
    title: "Live on Solana Devnet",
    tag: "Summary",
    summary: "sparta.kierkegaard.space · Open-source repo · Live MCP endpoint.",
    transcript:
      "SPARTA is live today at sparta.kierkegaard.space with open-source code on GitHub, 25 on-chain Devnet markets, 5 live sports news networks, and a 13-tool AI agent MCP server. Data by CoinGecko API.",
    routeHref: "/app",
    routeLabel: "Launch SPARTA",
  },
];

const ONCHAIN_PROOFS = [
  {
    label: "PREDICT Spark Program (Devnet)",
    value: "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV",
    href: "https://explorer.solana.com/address/EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV?cluster=devnet",
  },
  {
    label: "SPARTA Devnet SPL USDC Mint",
    value: "FTLkSVfSJoon2tYyCym7ejUNEHw7yceySJm2rD77haEP",
    href: "https://explorer.solana.com/address/FTLkSVfSJoon2tYyCym7ejUNEHw7yceySJm2rD77haEP?cluster=devnet",
  },
  {
    label: "Live Streamable HTTP MCP Server",
    value: "https://sparta.kierkegaard.space/api/mcp",
    href: "/api/mcp",
  },
  {
    label: "Public GitHub Repository",
    value: "github.com/David-glitc/sparta",
    href: "https://github.com/David-glitc/sparta",
  },
];

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function DemoPlayerClient() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(120);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const [readerTab, setReaderTab] = useState<"transcript" | "summary">("transcript");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeChapter = useMemo(() => {
    for (let i = DEMO_CHAPTERS.length - 1; i >= 0; i--) {
      if (currentTime >= DEMO_CHAPTERS[i].startSec) return DEMO_CHAPTERS[i];
    }
    return DEMO_CHAPTERS[0];
  }, [currentTime]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = playbackRate;
  }, [playbackRate]);

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      try {
        await v.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const seekTo = async (sec: number, autoPlay = true) => {
    const v = videoRef.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(duration || 120, sec));
    v.currentTime = clamped;
    setCurrentTime(clamped);
    if (autoPlay && v.paused) {
      try {
        await v.play();
        setPlaying(true);
      } catch {
        // user gesture required
      }
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => { setCopiedKey(null); }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const cycleRate = () => {
    setPlaybackRate((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#07090F] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0E17]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Live App
            </Link>
            <SpartaLogo size={24} />
            <span className="hidden text-xs font-extrabold tracking-wider text-slate-300 uppercase sm:inline">
              Product Demo
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 md:inline-flex">
              <Radio className="h-3 w-3" />
              Solana Devnet Live
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy("page", "https://sparta.kierkegaard.space/demo")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
            >
              {copiedKey === "page" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedKey === "page" ? "Copied Link" : "Share /demo"}
            </button>
            <a
              href="/demo.mp4"
              download="SPARTA-Live-Demo.mp4"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F7DF3] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
            >
              <Download className="h-3.5 w-3.5" />
              Download MP4
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left: Managed Video Player + Chapter Bar */}
        <section className="space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0D111C] shadow-2xl">
            <div className="relative aspect-video w-full bg-black">
              <video
                ref={videoRef}
                src="/demo.mp4"
                playsInline
                preload="metadata"
                onClick={togglePlay}
                onPlay={() => { setPlaying(true); }}
                onPause={() => { setPlaying(false); }}
                onEnded={() => { setPlaying(false); }}
                onTimeUpdate={(e) => { setCurrentTime(e.currentTarget.currentTime); }}
                onLoadedMetadata={(e) => {
                  if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
                    setDuration(e.currentTarget.duration);
                  }
                }}
                className="h-full w-full cursor-pointer object-contain"
              />

              {!playing && (
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label="Play SPARTA product demo"
                  className="group absolute inset-0 flex items-center justify-center bg-black/30 transition hover:bg-black/20"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-[#0B0F1A]/90 text-white shadow-xl transition group-hover:scale-105 group-hover:border-emerald-400/60">
                    <Play className="ml-0.5 h-7 w-7 fill-current" />
                  </span>
                </button>
              )}

              {/* Active Chapter Pill Overlay */}
              <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-bold text-slate-200">{activeChapter.timeLabel}</span>
                <span className="text-[11px] font-semibold text-white">{activeChapter.title}</span>
              </div>
            </div>

            {/* Managed Controls Bar */}
            <div className="space-y-3 border-t border-white/10 bg-[#0B0E17] px-4 py-3.5">
              {/* Interactive Chapter Progress Scrubber */}
              <div
                role="slider"
                aria-label="Seek video"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  void seekTo(ratio * duration, false);
                }}
                className="group relative h-2.5 w-full cursor-pointer rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#4F7DF3] transition-[width] duration-150"
                  style={{ width: `${progressPct}%` }}
                />
                {DEMO_CHAPTERS.map((ch) => {
                  const leftPct = duration > 0 ? (ch.startSec / duration) * 100 : 0;
                  return (
                    <span
                      key={ch.id}
                      title={`${ch.timeLabel} · ${ch.title}`}
                      style={{ left: `${leftPct}%` }}
                      className="pointer-events-none absolute top-0 h-full w-0.5 bg-[#07090F]/80"
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white transition hover:bg-white/10"
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition hover:bg-white/10"
                    aria-label={muted ? "Unmute" : "Mute"}
                  >
                    {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <span className="ml-1 font-mono text-xs font-semibold text-slate-300">
                    {formatClock(currentTime)} <span className="text-slate-500">/</span> {formatClock(duration)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cycleRate}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs font-bold text-slate-200 transition hover:bg-white/10"
                  >
                    {playbackRate}x
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy("mp4", "https://sparta.kierkegaard.space/demo.mp4")}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-slate-200 transition hover:bg-white/10"
                  >
                    {copiedKey === "mp4" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === "mp4" ? "Copied /demo.mp4" : "Copy /demo.mp4"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Chapter Chips */}
          <div className="rounded-2xl border border-white/10 bg-[#0D111C] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-extrabold tracking-wider text-slate-300 uppercase">
                Jump to Feature Chapter
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                Click any timestamp to jump directly
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapter.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => seekTo(ch.startSec, true)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                      isActive
                        ? "border-emerald-400/50 bg-emerald-500/10"
                        : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-emerald-400">
                          {ch.timeLabel}
                        </span>
                        <span className="truncate text-xs font-bold text-white">{ch.title}</span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">{ch.summary}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Metrics Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Live Devnet Markets", value: "25 On-Chain" },
              { label: "Verified Devnet Vol", value: "$112,500" },
              { label: "Live News Networks", value: "5 Outlets" },
              { label: "AI Agent MCP Tools", value: "13 Tools" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/10 bg-[#0D111C] p-3.5"
              >
                <p className="text-[11px] font-semibold text-slate-400">{stat.label}</p>
                <p className="mt-1 text-base font-extrabold text-white">{stat.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Synchronized Transcript & Executive Summary Reader */}
        <aside className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0D111C] lg:col-span-4 lg:max-h-[calc(100vh-6rem)]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
              <button
                type="button"
                onClick={() => { setReaderTab("transcript"); }}
                className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                  readerTab === "transcript"
                    ? "bg-[#4F7DF3] text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Transcript Reader
              </button>
              <button
                type="button"
                onClick={() => { setReaderTab("summary"); }}
                className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                  readerTab === "summary"
                    ? "bg-[#4F7DF3] text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Summary & Proofs
              </button>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <Clock className="h-3 w-3" />
              2:00
            </span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {readerTab === "transcript" ? (
              DEMO_CHAPTERS.map((ch) => {
                const isActive = ch.id === activeChapter.id;
                return (
                  <div
                    key={ch.id}
                    onClick={() => seekTo(ch.startSec, true)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition ${
                      isActive
                        ? "border-emerald-400/50 bg-emerald-500/10"
                        : "border-white/10 bg-white/[0.02] hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-400">
                        {ch.timeLabel}
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-300">
                          {ch.tag}
                        </span>
                      </span>
                      {ch.routeHref && (
                        <Link
                          href={ch.routeHref}
                          onClick={(e) => { e.stopPropagation(); }}
                          className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#7AA2FF] hover:underline"
                        >
                          {ch.routeLabel}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-extrabold text-white">{ch.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {ch.transcript}
                    </p>
                  </div>
                );
              })
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Zap className="h-4 w-4" />
                    <h3 className="text-xs font-extrabold tracking-wider uppercase">
                      What SPARTA Ships Live
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    SPARTA is a social sports prediction market venue on Solana combining a{" "}
                    <strong className="text-white">5-network live sports wire</strong> (BBC Sport,
                    Sky Sports, ESPN, The Guardian, CBS Sports), entity-matched news-to-market
                    creation, live Polymarket CLOB orderbook depth, CoinGecko sports fan token &amp;
                    collateral pricing, and a{" "}
                    <strong className="text-white">13-tool Streamable HTTP MCP server</strong> for AI
                    agents with human-in-the-loop order approvals.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Shield className="h-4 w-4 text-[#4F7DF3]" />
                    <h3 className="text-xs font-extrabold tracking-wider uppercase">
                      Verified On-Chain & Live Links
                    </h3>
                  </div>
                  {ONCHAIN_PROOFS.map((proof) => (
                    <a
                      key={proof.label}
                      href={proof.href}
                      target={proof.href.startsWith("http") ? "_blank" : undefined}
                      rel={proof.href.startsWith("http") ? "noreferrer" : undefined}
                      className="block rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-white/25 hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-400">
                          {proof.label}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                      <p className="mt-1 truncate font-mono text-xs font-bold text-white">
                        {proof.value}
                      </p>
                    </a>
                  ))}
                </div>

                <p className="text-center text-[11px] text-slate-500">
                  Data by CoinGecko API · Built on Solana Devnet
                </p>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
