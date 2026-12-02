"use client";

import React from "react";

interface SpartaLogoProps {
  size?: number;
  variant?: "exotic" | "mono-light" | "mono-dark";
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export const SPARTA_LOGO_SVG_STRING = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="spartaCobalt" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="55%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#spartaCobalt)"/>
  <path d="M16 20.5C21 13 31 10.5 41 14C45.5 15.5 49 18.5 51 22.2C45.5 19.4 38.5 18.2 32 19.4C25.5 20.6 20.5 23.4 16 20.5Z" fill="#FFFFFF" fill-opacity="0.92"/>
  <path d="M32 19.5L46 47.5L38.6 49.5L32 34.8L25.4 49.5L18 47.5L32 19.5Z" fill="#FFFFFF"/>
</svg>`;

/**
 * Finalized SPARTA Brand Logo
 * Uses the sculptural obsidian/silver/electric-cobalt Spartan Corinthian Helmet emblem (zero green).
 */
export function SpartaLogo({
  size = 36,
  variant = "exotic",
  showWordmark = true,
  subtitle,
  className = "",
}: SpartaLogoProps) {
  const src =
    variant === "mono-dark"
      ? "/brand/sparta-helmet-isolated.png"
      : "/brand/sparta-helmet-bg.png";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src={src}
        alt="SPARTA"
        width={size}
        height={size}
        className="shrink-0 rounded-[28%] object-cover shadow-sm"
        style={{ width: size, height: size }}
      />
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
