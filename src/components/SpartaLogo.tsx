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
  <rect x="3" y="3" width="58" height="58" rx="18" fill="#000000"/>
  <path d="M16 20.5C21 13 31 10.5 41 14C45.5 15.5 49 18.5 51 22.2C45.5 19.4 38.5 18.2 32 19.4C25.5 20.6 20.5 23.4 16 20.5Z" fill="#3B82F6"/>
  <path d="M32 19.5L46 47.5L38.6 49.5L32 34.8L25.4 49.5L18 47.5L32 19.5Z" fill="#FFFFFF"/>
</svg>`;

/**
 * Flagship SPARTA Brand Lockup
 * Pairs the finalized electric-blue rim-lit Spartan Helmet mark (/brand/1-logo.png)
 * with the exact custom SPΛRTΛ wordmark (/brand/4-wordmark-only.png & /brand/4b-wordmark-only-dark.png).
 */
export function SpartaLogo({
  size = 36,
  variant = "exotic",
  showWordmark = true,
  subtitle,
  className = "",
}: SpartaLogoProps) {
  const wordmarkHeight = Math.max(14, Math.round(size * 0.46));

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/brand/1-logo.png"
        alt="SPARTA"
        width={size}
        height={size}
        className="shrink-0 rounded-[26%] bg-black object-cover shadow-sm ring-1 ring-white/10"
        style={{ width: size, height: size }}
      />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          {variant === "mono-light" ? (
            <img
              src="/brand/4-wordmark-only.png"
              alt="SPARTA"
              style={{ height: wordmarkHeight, width: "auto" }}
              className="object-contain object-left"
            />
          ) : variant === "mono-dark" ? (
            <img
              src="/brand/4b-wordmark-only-dark.png"
              alt="SPARTA"
              style={{ height: wordmarkHeight, width: "auto" }}
              className="object-contain object-left"
            />
          ) : (
            <>
              <img
                src="/brand/4b-wordmark-only-dark.png"
                alt="SPARTA"
                style={{ height: wordmarkHeight, width: "auto" }}
                className="object-contain object-left dark:hidden"
              />
              <img
                src="/brand/4-wordmark-only.png"
                alt="SPARTA"
                style={{ height: wordmarkHeight, width: "auto" }}
                className="hidden object-contain object-left dark:block"
              />
            </>
          )}
          {subtitle && (
            <span className="mt-1 text-[10px] font-semibold tracking-wide text-[var(--muted)]">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
