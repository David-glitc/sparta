"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Eye, EyeOff, Share2 } from "@/components/icons";
import { SpartaLogo } from "./SpartaLogo";
import { playClickSound, playFillSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";

type CardStyle = "obsidian" | "emerald" | "ceramic";

interface PnlCardProps {
  handle: string;
  referralCode: string;
  marketQuestion?: string;
  outcome?: "YES" | "NO";
  entryCents?: number;
  currentCents?: number;
  pnlUsd?: number;
  roiPct?: number;
}

export function PnlCardStudio({
  handle,
  referralCode,
  marketQuestion = "SPARTA Live Portfolio",
  outcome,
  entryCents,
  currentCents,
  pnlUsd = 0,
  roiPct = 0,
}: PnlCardProps) {
  const [style, setStyle] = useState<CardStyle>("obsidian");
  const [hideUsd, setHideUsd] = useState(false);
  const [copied, setCopied] = useState(false);
  const hasPositionPrice =
    Boolean(outcome) && typeof entryCents === "number" && typeof currentCents === "number";
  const roiSign = roiPct > 0 ? "+" : "";
  const pnlSign = pnlUsd >= 0 ? "+" : "-";

  const refUrl = `https://sparta.kierkegaard.space/u/${encodeURIComponent(handle)}?ref=${encodeURIComponent(referralCode)}`;

  const copyRef = () => {
    playClickSound();
    void copyText(refUrl).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => { setCopied(false); }, 2000);
    });
  };

  const downloadPng = () => {
    playFillSound();
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 630;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    // Background per selected style
    if (style === "obsidian") {
      const g = ctx.createLinearGradient(0, 0, 1200, 630);
      g.addColorStop(0, "#05070D");
      g.addColorStop(1, "#0D1A38");
      ctx.fillStyle = g;
    } else if (style === "emerald") {
      const g = ctx.createLinearGradient(0, 0, 1200, 630);
      g.addColorStop(0, "#04120D");
      g.addColorStop(1, "#073626");
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(0, 0, 1200, 630);
      g.addColorStop(0, "#F8FAFC");
      g.addColorStop(1, "#E2E8F0");
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, 1200, 630);

    const isLight = style === "ceramic";
    ctx.fillStyle = isLight ? "#0C1220" : "#F8FAFC";
    ctx.font = "800 32px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("SPARTA", 68, 86);

    ctx.fillStyle = isLight ? "#475569" : "#94A3B8";
    ctx.font = "700 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(
      hasPositionPrice
        ? `@${handle}  ·  ${outcome} ${entryCents}¢ → ${currentCents}¢`
        : `@${handle}  ·  SOLANA MAINNET`,
      68,
      165
    );

    ctx.fillStyle = isLight ? "#0C1220" : "#FFFFFF";
    ctx.font = "800 38px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(marketQuestion.slice(0, 52), 68, 232);

    ctx.fillStyle =
      roiPct < 0
        ? "#EF4444"
        : style === "obsidian"
          ? "#10D87E"
          : style === "emerald"
            ? "#34D399"
            : "#059669";
    ctx.font = "800 124px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${roiSign}${roiPct.toFixed(1)}%`, 68, 410);

    if (!hideUsd) {
      ctx.fillStyle = isLight ? "#0C1220" : "#E2E8F0";
      ctx.font = "800 44px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(`${pnlSign}$${Math.abs(pnlUsd).toFixed(2)} USDC`, 68, 476);
    }

    ctx.fillStyle = isLight ? "#2563EB" : "#60A5FA";
    ctx.font = "700 22px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`Code: ${referralCode}   ·   sparta.kierkegaard.space`, 68, 566);

    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `sparta-pnl-${handle}-${style}.png`;
    a.click();
  };

  const cardTheme =
    style === "obsidian"
      ? "bg-gradient-to-br from-[#060912] via-[#0B152C] to-[#081020] text-white ring-1 ring-blue-500/30"
      : style === "emerald"
        ? "bg-gradient-to-br from-[#04120C] via-[#082A1E] to-[#04140E] text-white ring-1 ring-emerald-400/30"
        : "bg-gradient-to-br from-[#FFFFFF] via-[#F1F5F9] to-[#E2E8F0] text-[#0C1220] ring-1 ring-slate-300/70";

  return (
    <div className="space-y-4">
      {/* Style Switcher + Privacy Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] p-1 text-xs font-bold">
          {(
            [
              { id: "obsidian", label: "Obsidian" },
              { id: "emerald", label: "Stadium" },
              { id: "ceramic", label: "Ceramic" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                playClickSound();
                setStyle(s.id);
              }}
              className={`rounded-full px-3.5 py-1.5 transition ${
                style === s.id ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            playClickSound();
            setHideUsd(!hideUsd);
          }}
          className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink-2)]"
        >
          {hideUsd ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {hideUsd ? "Show USD" : "Hide USD"}
        </button>
      </div>

      {/* Live PnL Card Preview */}
      <div className={`squircle-lg relative overflow-hidden p-6 shadow-xl transition-all duration-300 ${cardTheme}`}>
        <div className="flex items-center justify-between">
          <SpartaLogo size={28} variant={style === "ceramic" ? "mono-dark" : "mono-light"} />
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold tabular-nums ${
              style === "ceramic" ? "bg-emerald-600/15 text-emerald-700" : "bg-emerald-500/20 text-emerald-300"
            }`}
          >
            {hasPositionPrice
              ? `${outcome} · ${entryCents}¢ → ${currentCents}¢`
              : "SOLANA MAINNET"}
          </span>
        </div>

        <div className="mt-5">
          <div className={`text-xs font-bold ${style === "ceramic" ? "text-slate-500" : "text-slate-400"}`}>
            @{handle}
          </div>
          <div className="mt-1 text-base font-extrabold leading-snug">{marketQuestion}</div>
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-3 tabular-nums">
          <span
            className={`text-5xl font-extrabold tracking-tight ${
              roiPct < 0
                ? "text-rose-500"
                : style === "ceramic"
                  ? "text-emerald-600"
                  : "text-emerald-400"
            }`}
          >
            {roiSign}
            {roiPct.toFixed(1)}%
          </span>
          {!hideUsd && (
            <span className={`text-xl font-extrabold ${style === "ceramic" ? "text-slate-800" : "text-slate-200"}`}>
              {pnlSign}${Math.abs(pnlUsd).toFixed(2)} USDC
            </span>
          )}
        </div>

        <div
          className={`mt-6 flex items-center justify-between border-t pt-3.5 text-xs font-bold ${
            style === "ceramic" ? "border-slate-300/60 text-slate-600" : "border-white/10 text-slate-300"
          }`}
        >
          <span>Ref: {referralCode}</span>
          <span>sparta.kierkegaard.space</span>
        </div>
      </div>

      {/* Export & Share Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={downloadPng}
          className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold"
        >
          <Download className="h-3.5 w-3.5" />
          Download PNG
        </button>
        <button
          type="button"
          onClick={copyRef}
          className="gloss-card inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-[var(--ink)]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[var(--yes-ink)]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied Link" : `Copy Code: ${referralCode}`}
        </button>
        <a
          href={`https://x.com/intent/tweet?text=${encodeURIComponent(
            `+${roiPct.toFixed(1)}% on "${marketQuestion}" on SPARTA. Join with code ${referralCode}: ${refUrl}`
          )}`}
          target="_blank"
          rel="noreferrer"
          className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold text-[var(--ink)]"
        >
          <Share2 className="h-3.5 w-3.5 text-[var(--accent)]" />
          Share to X
        </a>
      </div>
    </div>
  );
}
