"use client";

import { useEffect, useState } from "react";
import { findClubAsset, getClubAsset } from "@/lib/sports-assets";
import { SportIcon } from "./SportIcons";
import { type SportKey } from "@/lib/types";

interface ClubBadgeProps {
  code: string;
  name?: string;
  logo?: string;
  sport?: Exclude<SportKey, "all">;
  size?: number;
  showCode?: boolean;
  showFullName?: boolean;
  className?: string;
}

// The verified crest from the club library, but only for that exact club: same code, a compatible
// sport, and (when a name is given) a matching name. ESPN reuses three-letter codes across leagues,
// so "BAR" for Barnsley must not borrow Barcelona's crest.
function curatedLogo(code: string, name: string | undefined, sport: Exclude<SportKey, "all"> | undefined): string | undefined {
  const asset = findClubAsset(code.trim().toUpperCase());
  if (!asset?.logo) return undefined;
  if (sport && sport !== asset.sport) return undefined;
  const n = (name ?? "").trim().toLowerCase();
  if (n && n !== asset.code.toLowerCase()) {
    const full = asset.name.toLowerCase();
    const short = asset.shortName.toLowerCase();
    if (!full.includes(n) && !n.includes(short) && !n.includes(full)) return undefined;
  }

  return asset.logo;
}

/**
 * Authentic Club & Team Identity Badge:
 * - Renders the official crest: the `logo` passed in (ESPN's, from the live feed), else the verified
 *   crest for that exact club from the club library.
 * - Otherwise, or if the image fails, a neutral monogram of the team code (never an invented crest),
 *   or the sport glyph for individual sports.
 */
export function ClubBadge({
  code,
  name,
  logo,
  sport,
  size = 18,
  showCode = true,
  showFullName = true,
  className = "",
}: ClubBadgeProps) {
  const club = getClubAsset(code);
  const [logoFailed, setLogoFailed] = useState(false);
  const logoUrl = logo || curatedLogo(code, name, sport);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const resolvedSport: Exclude<SportKey, "all"> = sport ?? club.sport ?? "football";
  const displayLabel = name || (showFullName ? club.name : club.code);
  const dotSize = Math.min(22, Math.max(14, size));
  const useRealLogo = Boolean(logoUrl && !logoFailed);
  // Without a real crest, a team shows its code rather than an invented badge; individual sports
  // (tennis, F1, fighters) have no badge at all, so they show the sport.
  const isTeamSport = resolvedSport === "football" || resolvedSport === "basketball";

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 select-none ${className}`}>
      {useRealLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={displayLabel}
          width={dotSize}
          height={dotSize}
          loading="lazy"
          decoding="async"
          onError={() => { setLogoFailed(true); }}
          className="shrink-0 object-contain"
          style={{ width: dotSize, height: dotSize }}
        />
      ) : isTeamSport ? (
        <span
          className="inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] font-semibold tracking-[-0.02em] text-[var(--ink-2)]"
          style={{ width: dotSize, height: dotSize, fontSize: Math.max(7, Math.round(dotSize * 0.34)) }}
          aria-hidden="true"
        >
          {code.trim().toUpperCase().slice(0, 3)}
        </span>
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

/** Sport glyph from the Feather-grid set in SportIcons. */
export function SportIllustration({
  sport,
  size = 44,
  className = "",
}: {
  sport: Exclude<SportKey, "all">;
  size?: number;
  className?: string;
}) {
  return <SportIcon sport={sport} size={size} strokeWidth={size > 40 ? 1.5 : 2} className={className} />;
}
