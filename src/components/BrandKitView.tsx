"use client";

import React, { useState } from "react";
import { Check, Copy, Download, Sparkles } from "lucide-react";
import { SPARTA_LOGO_SVG_STRING, SpartaLogo } from "./SpartaLogo";
import { MonochromeTexture } from "./MonochromeTexture";
import { SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";

const PALETTE = [
  { name: "Alabaster Canvas", token: "--bg", hex: "#F5F7FB", role: "Light mode primary background" },
  { name: "Ceramic White", token: "--surface", hex: "#FFFFFF", role: "Glossy squircle cards & panels" },
  { name: "Velvet Obsidian", token: "--bg (dark)", hex: "#080A0F", role: "Dark mode primary background" },
  { name: "Deep Ink", token: "--ink", hex: "#0C1220", role: "High-contrast primary typography" },
  { name: "Electric Cobalt", token: "--accent", hex: "#2563EB", role: "Primary glossy CTAs & active states" },
  { name: "Solar Gold", token: "--gold", hex: "#D98A12", role: "Creator rewards & hot-take highlights" },
  { name: "Signal Emerald", token: "--yes", hex: "#00B86B", role: "YES odds, instant fills & profits" },
  { name: "Vivid Coral", token: "--no", hex: "#F04438", role: "NO odds, live match pulse & alerts" },
];

export function BrandKitView() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const downloadSvg = () => {
    const blob = new Blob([SPARTA_LOGO_SVG_STRING], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sparta-crest-logo.svg";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="gloss-card squircle-lg relative overflow-hidden p-7">
        <MonochromeTexture intensity={1.1} />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--gold)]">
              <Sparkles className="h-3.5 w-3.5" /> SPARTA Brand Kit · v2.0
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              Exotic Crest. Bright Ceramic Gloss.
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--ink-2)]">
              Sculptural winged Spartan crest, Onest geometric typography, continuous squircle
              surfaces, and Light + Dark ceramic palettes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => copyText("svg", SPARTA_LOGO_SVG_STRING)}
              className="gloss-card inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink)]"
            >
              {copiedKey === "svg" ? (
                <Check className="h-3.5 w-3.5 text-[var(--yes)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedKey === "svg" ? "Copied SVG" : "Copy Logo SVG"}
            </button>
            <button
              onClick={downloadSvg}
              className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Download .SVG
            </button>
          </div>
        </div>
      </div>

      {/* Logo Lockups */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--muted)]">
          01 · Exotic Crest Lockups
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div className="gloss-card squircle-md flex flex-col items-center justify-center p-7">
            <SpartaLogo size={52} variant="exotic" subtitle="Trade the game" />
            <span className="mt-4 text-[11px] font-semibold text-[var(--muted)]">
              Primary · Exotic Gold Crest
            </span>
          </div>
          <div className="squircle-md flex flex-col items-center justify-center border border-white/10 bg-[#080A0F] p-7 text-white">
            <SpartaLogo size={52} variant="mono-light" subtitle="Dark Surface" />
            <span className="mt-4 text-[11px] font-semibold text-slate-400">
              Monochrome Light
            </span>
          </div>
          <div className="squircle-md flex flex-col items-center justify-center border border-slate-200 bg-white p-7">
            <SpartaLogo size={52} variant="mono-dark" subtitle="Light Surface" />
            <span className="mt-4 text-[11px] font-semibold text-slate-500">
              Monochrome Dark
            </span>
          </div>
        </div>
      </div>

      {/* Colour Palette */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--muted)]">
          02 · Bright Light &amp; Dark Palette (Click to Copy HEX)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {PALETTE.map((c) => (
            <button
              key={c.name}
              onClick={() => copyText(c.name, c.hex)}
              className="gloss-card squircle-sm flex items-center gap-3.5 p-3.5 text-left"
            >
              <div
                className="h-11 w-11 shrink-0 rounded-xl border border-black/10 shadow-inner"
                style={{ backgroundColor: c.hex }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[var(--ink)]">{c.name}</span>
                  <span className="text-xs font-bold text-[var(--accent)] tabular-nums">
                    {copiedKey === c.name ? "Copied!" : c.hex}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-[var(--muted)]">{c.role}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Typography + Token Icons */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="gloss-card squircle-md p-5">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            03 · Typography
          </span>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            Onest Sans
          </p>
          <p className="mt-1.5 text-sm text-[var(--ink-2)]">
            Used across every headline, feed take, button, and tabular live score (`63¢`, `2–1`).
          </p>
        </div>
        <div className="gloss-card squircle-md p-5">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--gold)]">
            04 · Payment &amp; Venue Marks
          </span>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span className="gloss-surface inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold text-[var(--ink)]">
              <UsdcIcon size={18} /> USDC
            </span>
            <span className="gloss-surface inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold text-[var(--ink)]">
              <SolIcon size={18} /> SOL
            </span>
            <span className="gloss-surface inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold text-[var(--ink)]">
              <WorldIcon size={16} className="text-[var(--yes)]" /> World
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
