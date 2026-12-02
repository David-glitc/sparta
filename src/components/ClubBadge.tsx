"use client";

import React from "react";
import { getClubAsset } from "@/lib/sports-assets";
import { SportKey } from "@/lib/types";

interface ClubBadgeProps {
  code: string;
  size?: number;
  showCode?: boolean;
  className?: string;
}

/**
 * 3-Color Circular Club Flag Badge
 * Renders the club's top 3 brand colors as a crisp circular tricolor flag (e.g. Man City: Blue/White/Blue + MCI).
 */
export function ClubBadge({
  code,
  size = 28,
  showCode = true,
  className = "",
}: ClubBadgeProps) {
  const club = getClubAsset(code);
  const uid = React.useId().replace(/:/g, "");

  return (
    <span className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        className="shrink-0 drop-shadow-xs"
        aria-label={club.name}
      >
        <defs>
          <clipPath id={`clip-${uid}`}>
            <circle cx="18" cy="18" r="16.5" />
          </clipPath>
          <linearGradient id={`gloss-${uid}`} x1="18" y1="1" x2="18" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#clip-${uid})`}>
          {/* 3 Vertical Tricolor Flag Bands */}
          <rect x="0" y="0" width="12.2" height="36" fill={club.colors[0]} />
          <rect x="12" y="0" width="12.2" height="36" fill={club.colors[1]} />
          <rect x="24" y="0" width="12" height="36" fill={club.colors[2]} />
          {/* Soft ceramic top specular sheen */}
          <ellipse cx="18" cy="9" rx="14" ry="8" fill={`url(#gloss-${uid})`} />
        </g>

        {/* Crisp circular ring */}
        <circle
          cx="18"
          cy="18"
          r="16.5"
          stroke="rgba(15, 23, 42, 0.18)"
          strokeWidth="1.2"
        />
      </svg>

      {showCode && (
        <span className="text-xs font-extrabold tracking-wide text-[var(--ink)]">
          {club.code}
        </span>
      )}
    </span>
  );
}

/**
 * Transparent-Background Minimalist Sport Vector Illustrations (Zero boxy backgrounds!)
 */
export function SportIllustration({
  sport,
  size = 44,
  className = "",
}: {
  sport: Exclude<SportKey, "all">;
  size?: number;
  className?: string;
}) {
  if (sport === "football") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2.2" />
        <polygon points="24,14 31,19 28,28 20,28 17,19" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
        <path d="M24 5v9M31 19l10-3M28 28l7 10M20 28l-7 10M17 19L7 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "basketball") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.1" />
        <path d="M5 24h38M24 5v38" stroke="currentColor" strokeWidth="1.8" />
        <path d="M11 10c7 6 7 22 0 28M37 10c-7 6-7 22 0 28" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "tennis") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="18" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.12" />
        <path d="M12 10c6 7 6 21 0 28M36 10c-6 7-6 21 0 28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "motorsport") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M8 31l6-11h18l8 6-3 5H8z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="15" cy="33" r="4" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="34" cy="33" r="4" stroke="currentColor" strokeWidth="2.2" />
        <path d="M22 20l4-6h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  // Combat / UFC Octagon
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <polygon
        points="16,6 32,6 42,16 42,32 32,42 16,42 6,32 6,16"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <polygon
        points="19,13 29,13 35,19 35,29 29,35 19,35 13,29 13,19"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.55"
      />
    </svg>
  );
}
