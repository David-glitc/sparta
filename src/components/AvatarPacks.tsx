"use client";

import React from "react";

export interface AvatarPackItem {
  id: string;
  label: string;
  from: string;
  to: string;
  symbol: "helmet" | "pitch" | "hoop" | "apex" | "crown" | "bolt";
}

export const DEFAULT_AVATAR_PACKS: AvatarPackItem[] = [
  { id: "spartan-blue", label: "Cobalt Crest", from: "#1D4ED8", to: "#0B1120", symbol: "helmet" },
  { id: "emerald-pitch", label: "Pitch Tactician", from: "#059669", to: "#064E3B", symbol: "pitch" },
  { id: "court-amber", label: "Courtside", from: "#D97706", to: "#451A03", symbol: "hoop" },
  { id: "apex-crimson", label: "Apex Lap", from: "#DC2626", to: "#450A0A", symbol: "apex" },
  { id: "royal-crown", label: "Sharp Crown", from: "#6366F1", to: "#1E1B4B", symbol: "crown" },
  { id: "volt-strike", label: "1-Click Volt", from: "#0284C7", to: "#0F172A", symbol: "bolt" },
];

export function PackAvatar({
  packId = "spartan-blue",
  size = 40,
  className = "",
}: {
  packId?: string;
  size?: number;
  className?: string;
}) {
  const pack = DEFAULT_AVATAR_PACKS.find((p) => p.id === packId) ?? DEFAULT_AVATAR_PACKS[0];
  const uid = React.useId().replace(/:/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={`shrink-0 rounded-full ring-1 ring-white/15 ${className}`}
      aria-label={pack.label}
    >
      <defs>
        <linearGradient id={`av-${uid}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pack.from} />
          <stop offset="100%" stopColor={pack.to} />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="24" fill={`url(#av-${uid})`} />
      {pack.symbol === "helmet" && (
        <path
          d="M15 20c3-6 9-8 16-5 2.5 1 4 3 5 5.5-4-2-9-2.8-13.5-1.8-3.8.8-6 2.5-7.5 1.3zM24 19l8 16-4.4 1.2L24 27.5l-3.6 8.7L16 35l8-16z"
          fill="#FFFFFF"
          fillOpacity="0.94"
        />
      )}
      {pack.symbol === "pitch" && (
        <g stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.92">
          <rect x="13" y="15" width="22" height="18" rx="3" />
          <line x1="24" y1="15" x2="24" y2="33" />
          <circle cx="24" cy="24" r="4" />
        </g>
      )}
      {pack.symbol === "hoop" && (
        <g stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.92">
          <circle cx="24" cy="24" r="10" />
          <path d="M14 24h20M24 14v20M17 17c4 4 4 10 0 14M31 17c-4 4-4 10 0 14" />
        </g>
      )}
      {pack.symbol === "apex" && (
        <path
          d="M14 31l8-15h4l8 15h-4.5l-5.5-10.5L18.5 31H14zm7-3h6v3h-6v-3z"
          fill="#FFFFFF"
          fillOpacity="0.94"
        />
      )}
      {pack.symbol === "crown" && (
        <path
          d="M13 31l2-13 6 5 3-7 3 7 6-5 2 13H13z"
          fill="#FFFFFF"
          fillOpacity="0.94"
        />
      )}
      {pack.symbol === "bolt" && (
        <path
          d="M26 12L15 26h8l-1 10 11-14h-8l1-10z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
      )}
    </svg>
  );
}
