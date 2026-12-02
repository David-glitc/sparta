"use client";

import React from "react";

export function UsdcIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-label="USDC">
      <circle cx="16" cy="16" r="16" fill="#2775CA" />
      <path
        d="M20.4 18.6c0-2-1.2-2.7-3.6-3-1.7-.2-2-.7-2-1.5 0-.8.6-1.3 1.7-1.3 1 0 1.6.4 1.9 1.2.1.2.3.3.5.3h1.1c.3 0 .5-.2.4-.5-.3-1.3-1.3-2.3-2.7-2.5V9.8c0-.3-.2-.5-.5-.5h-1c-.3 0-.5.2-.5.5v1.4c-1.8.3-3 1.4-3 3 0 1.9 1.2 2.7 3.6 3 1.6.2 2 .7 2 1.6 0 .9-.8 1.5-1.9 1.5-1.3 0-2-.5-2.3-1.4-.1-.2-.3-.4-.5-.4h-1.1c-.3 0-.5.2-.4.5.4 1.5 1.4 2.5 3.1 2.8v1.4c0 .3.2.5.5.5h1c.3 0 .5-.2.5-.5v-1.4c1.9-.3 3.2-1.5 3.2-3.2z"
        fill="#FFFFFF"
      />
      <path
        d="M12.7 24.4c-3.9-1.4-6-5.7-4.6-9.6.8-2.2 2.5-3.9 4.6-4.6.3-.1.4-.4.3-.7l-.3-.8c-.1-.3-.4-.4-.7-.3-4.9 1.7-7.4 7-5.7 11.9.9 2.7 3 4.8 5.7 5.7.3.1.6-.1.7-.3l.3-.8c.1-.3-.1-.5-.3-.5zm6.6-16.8c-.3-.1-.6.1-.7.3l-.3.8c-.1.3.1.6.3.7 3.9 1.4 6 5.7 4.6 9.6-.8 2.2-2.5 3.9-4.6 4.6-.3.1-.4.4-.3.7l.3.8c.1.3.4.4.7.3 4.9-1.7 7.4-7 5.7-11.9-.9-2.7-3-4.8-5.7-5.7z"
        fill="#FFFFFF"
        fillOpacity="0.9"
      />
    </svg>
  );
}

export function SolIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-label="SOL">
      <circle cx="16" cy="16" r="16" fill="#0B0F1A" />
      <defs>
        <linearGradient id={`sol-${uid}`} x1="7" y1="24" x2="25" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9945FF" />
          <stop offset="50%" stopColor="#26A1FF" />
          <stop offset="100%" stopColor="#14F195" />
        </linearGradient>
      </defs>
      <path d="M9.6 20.8c.2-.2.5-.3.8-.3h13.8c.5 0 .7.6.4.9l-2.4 2.4c-.2.2-.5.3-.8.3H7.6c-.5 0-.7-.6-.4-.9l2.4-2.4z" fill={`url(#sol-${uid})`} />
      <path d="M9.6 8.3c.2-.2.5-.3.8-.3h13.8c.5 0 .7.6.4.9l-2.4 2.4c-.2.2-.5.3-.8.3H7.6c-.5 0-.7-.6-.4-.9l2.4-2.4z" fill={`url(#sol-${uid})`} />
      <path d="M22.4 14.5c-.2-.2-.5-.3-.8-.3H7.8c-.5 0-.7.6-.4.9l2.4 2.4c.2.2.5.3.8.3h13.8c.5 0 .7-.6.4-.9l-2.4-2.4z" fill={`url(#sol-${uid})`} />
    </svg>
  );
}

/** World (world.xyz) — Solana Prediction Markets Provider Mark */
export function WorldIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-label="World.xyz">
      <rect width="32" height="32" rx="9" fill="#0B101D" />
      <circle cx="16" cy="16" r="9.5" stroke="#60A5FA" strokeWidth="1.8" />
      <ellipse cx="16" cy="16" rx="4.4" ry="9.5" stroke="#38BDF8" strokeWidth="1.5" />
      <path d="M6.8 16h18.4M8.5 11.8h15M8.5 20.2h15" stroke="#93C5FD" strokeWidth="1.35" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

/** Polymarket — Iconic geometric cobalt brand mark */
export function PolymarketIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-label="Polymarket">
      <rect width="32" height="32" rx="9" fill="#2E5CFF" />
      <path
        d="M10 9.5L22.5 13.5V18.5L10 22.5V9.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M10 16L22.5 13.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M10 16L22.5 18.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Kalshi — Iconic regulated prediction exchange emerald mark */
export function KalshiIcon({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-label="Kalshi">
      <rect width="32" height="32" rx="9" fill="#00D285" />
      <path
        d="M11 9.5V22.5M11 16L20.5 9.5M14.5 13.7L21 22.5"
        stroke="#041F14"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GoogleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function XLogoIcon({ size = 15, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
