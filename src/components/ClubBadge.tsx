"use client";

import React from "react";
import { getClubAsset } from "@/lib/sports-assets";
import { SportKey } from "@/lib/types";

const NON_FOOTBALL_SPORT_BY_CODE: Record<string, Exclude<SportKey, "all">> = {
  BOS: "basketball",
  LAL: "basketball",
  GSW: "basketball",
  DEN: "basketball",
  NYK: "basketball",
  MIA: "basketball",
  ALC: "tennis",
  SIN: "tennis",
  DJO: "tennis",
  ZVE: "tennis",
  FER: "motorsport",
  RBR: "motorsport",
  MCL: "motorsport",
  MER: "motorsport",
  TOP: "esports",
  VOL: "esports",
  JON: "esports",
  PER: "esports",
};

interface ClubBadgeProps {
  code: string;
  name?: string;
  sport?: Exclude<SportKey, "all">;
  size?: number;
  showCode?: boolean;
  showFullName?: boolean;
  className?: string;
}

/**
 * Clean Identity Badge (Zero shields, zero text inside icons):
 * - Football: Crisp 2-tone circular kit disc + full club name (nowrap).
 * - Basketball, Tennis, F1, UFC: Crisp monochrome Sport Icon + full team/athlete name.
 */
export function ClubBadge({
  code,
  name,
  sport,
  size = 18,
  showCode = true,
  showFullName = true,
  className = "",
}: ClubBadgeProps) {
  const club = getClubAsset(code);
  const uid = React.useId().replace(/:/g, "");
  const resolvedSport: Exclude<SportKey, "all"> =
    sport ?? NON_FOOTBALL_SPORT_BY_CODE[code.toUpperCase()] ?? "football";
  const isFootball = resolvedSport === "football";
  const displayLabel = name || (showFullName ? club.name : club.code);
  const dotSize = Math.min(20, Math.max(14, size));

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 select-none ${className}`}>
      {isFootball ? (
        <svg
          width={dotSize}
          height={dotSize}
          viewBox="0 0 24 24"
          fill="none"
          className="shrink-0"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`kit-${uid}`}>
              <circle cx="12" cy="12" r="10.5" />
            </clipPath>
          </defs>
          <g clipPath={`url(#kit-${uid})`}>
            <rect x="0" y="0" width="24" height="24" fill={club.colors[0]} />
            <path d="M12 0H24V24H12Z" fill={club.colors[1]} />
            <path d="M10.5 0H13.5V24H10.5Z" fill={club.colors[2]} fillOpacity="0.85" />
          </g>
          <circle cx="12" cy="12" r="10.5" stroke="rgba(15,23,42,0.16)" strokeWidth="1" />
        </svg>
      ) : (
        <span
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--ink-2)]"
          style={{ width: dotSize + 2, height: dotSize + 2 }}
          aria-hidden="true"
        >
          <SportIllustration sport={resolvedSport} size={Math.round(dotSize * 0.72)} />
        </span>
      )}

      {showCode && (
        <span className="truncate whitespace-nowrap text-[12.5px] font-bold tracking-[-0.015em] text-[var(--ink)] sm:text-[13px]">
          {displayLabel}
        </span>
      )}
    </span>
  );
}

/**
 * Minimalist Sport Vector Icons (Football, Basketball, Tennis, Formula 1, UFC/Combat)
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
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2.4" />
        <polygon points="24,14 31,19 28,28 20,28 17,19" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
        <path d="M24 5v9M31 19l10-3M28 28l7 10M20 28l-7 10M17 19L7 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "basketball") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="19" stroke="currentColor" strokeWidth="2.4" fill="currentColor" fillOpacity="0.1" />
        <path d="M5 24h38M24 5v38" stroke="currentColor" strokeWidth="1.8" />
        <path d="M11 10c7 6 7 22 0 28M37 10c-7 6-7 22 0 28" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "tennis") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="18" stroke="currentColor" strokeWidth="2.4" fill="currentColor" fillOpacity="0.12" />
        <path d="M12 10c6 7 6 21 0 28M36 10c-6 7-6 21 0 28" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (sport === "motorsport") {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
        <path d="M8 31l6-11h18l8 6-3 5H8z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="15" cy="33" r="4" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="34" cy="33" r="4" stroke="currentColor" strokeWidth="2.2" />
        <path d="M22 20l4-6h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <polygon
        points="16,6 32,6 42,16 42,32 32,42 16,42 6,32 6,16"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  );
}
