"use client";

import React from "react";

interface SpartaLogoProps {
  size?: number;
  variant?: "exotic" | "mono-light" | "mono-dark";
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Palette-Matched Exotic SPARTA Crest
 * Harmonized with Electric Cobalt (#2563EB -> #60A5FA), Pure Ceramic White, and Signal Emerald accent diamond.
 */
export const SPARTA_LOGO_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="spartaCobalt" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="55%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
    <linearGradient id="spartaGloss" x1="32" y1="2" x2="32" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#spartaCobalt)"/>
  <rect x="4" y="4" width="56" height="26" rx="16" fill="url(#spartaGloss)"/>
  <path d="M16 20.5C21 13 31 10.5 41 14C45.5 15.5 49 18.5 51 22.2C45.5 19.4 38.5 18.2 32 19.4C25.5 20.6 20.5 23.4 16 20.5Z" fill="#FFFFFF" fill-opacity="0.92"/>
  <path d="M32 19.5L46 47.5L38.6 49.5L32 34.8L25.4 49.5L18 47.5L32 19.5Z" fill="#FFFFFF"/>
  <path d="M32 40L36.4 46.2L32 51.6L27.6 46.2L32 40Z" fill="#10D87E"/>
</svg>`;

export function SpartaLogo({
  size = 36,
  variant = "exotic",
  showWordmark = true,
  subtitle,
  className = "",
}: SpartaLogoProps) {
  const uid = React.useId().replace(/:/g, "");

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id={`shell-${uid}`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop
              offset="0%"
              stopColor={
                variant === "exotic" ? "#3B82F6" : variant === "mono-dark" ? "#F1F5F9" : "#1E293B"
              }
            />
            <stop
              offset="55%"
              stopColor={
                variant === "exotic" ? "#2563EB" : variant === "mono-dark" ? "#E2E8F0" : "#0F172A"
              }
            />
            <stop
              offset="100%"
              stopColor={
                variant === "exotic" ? "#1D4ED8" : variant === "mono-dark" ? "#CBD5E1" : "#06080D"
              }
            />
          </linearGradient>
          <linearGradient id={`gloss-${uid}`} x1="32" y1="2" x2="32" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect x="3" y="3" width="58" height="58" rx="18" fill={`url(#shell-${uid})`} />
        <rect x="4" y="4" width="56" height="26" rx="16" fill={`url(#gloss-${uid})`} />

        {/* Sweeping Exotic Spartan Plume */}
        <path
          d="M16 20.5C21 13 31 10.5 41 14C45.5 15.5 49 18.5 51 22.2C45.5 19.4 38.5 18.2 32 19.4C25.5 20.6 20.5 23.4 16 20.5Z"
          fill={variant === "mono-dark" ? "#0C1220" : "#FFFFFF"}
          fillOpacity="0.92"
        />

        {/* Faceted Lambda Spearhead */}
        <path
          d="M32 19.5L46 47.5L38.6 49.5L32 34.8L25.4 49.5L18 47.5L32 19.5Z"
          fill={variant === "mono-dark" ? "#0C1220" : "#FFFFFF"}
        />
        <path
          d="M32 19.5L38.6 49.5L32 34.8V19.5Z"
          fill={variant === "exotic" ? "#1D4ED8" : "#64748B"}
          fillOpacity="0.22"
        />

        {/* Emerald Signal Jewel */}
        <path
          d="M32 40L36.4 46.2L32 51.6L27.6 46.2L32 40Z"
          fill={variant === "exotic" ? "#10D87E" : variant === "mono-dark" ? "#2563EB" : "#94A3B8"}
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`text-[16px] font-extrabold tracking-[0.14em] ${
              variant === "mono-dark" ? "text-[#0C1220]" : "text-[var(--ink)]"
            }`}
          >
            SPARTA
          </span>
          {subtitle && (
            <span className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">{subtitle}</span>
          )}
        </span>
      )}
    </span>
  );
}
