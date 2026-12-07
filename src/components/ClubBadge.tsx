"use client";

import React, { useEffect, useState } from "react";
import { getClubAsset } from "@/lib/sports-assets";
import { SportIcon } from "./SportIcons";
import { SportKey } from "@/lib/types";

type CrestPattern = "halves" | "stripes" | "sash" | "hoops" | "chevron" | "split" | "ring" | "quarter";

interface CrestStyle {
  colors: [string, string, string];
  pattern: CrestPattern;
  sport?: Exclude<SportKey, "all">;
  aliases: string[];
  codes: string[];
}

const CREST_PALETTE: CrestStyle[] = [
  // Football
  { codes: ["ARS"], aliases: ["arsenal"], sport: "football", colors: ["#EF0107", "#FFFFFF", "#063672"], pattern: "split" },
  { codes: ["MCI"], aliases: ["manchester city", "man city"], sport: "football", colors: ["#6CABDD", "#FFFFFF", "#1C2C5B"], pattern: "ring" },
  { codes: ["LIV"], aliases: ["liverpool"], sport: "football", colors: ["#C8102E", "#00B2A9", "#F6EB61"], pattern: "chevron" },
  { codes: ["CHE"], aliases: ["chelsea"], sport: "football", colors: ["#034694", "#FFFFFF", "#DBA111"], pattern: "ring" },
  { codes: ["RMA"], aliases: ["real madrid"], sport: "football", colors: ["#FFFFFF", "#FEBE10", "#00529F"], pattern: "sash" },
  { codes: ["BAR"], aliases: ["barcelona", "fc barcelona"], sport: "football", colors: ["#004D98", "#A50044", "#EDBB00"], pattern: "stripes" },
  { codes: ["FCB", "BAY"], aliases: ["bayern", "bayern munich"], sport: "football", colors: ["#DC052D", "#0066B2", "#FFFFFF"], pattern: "quarter" },
  { codes: ["INT"], aliases: ["inter milan", "internazionale", "inter"], sport: "football", colors: ["#010E80", "#111111", "#D4AF37"], pattern: "stripes" },
  { codes: ["ACM", "MIL"], aliases: ["ac milan", "milan"], sport: "football", colors: ["#FB090B", "#111111", "#FFFFFF"], pattern: "stripes" },
  { codes: ["PSG"], aliases: ["paris saint", "psg"], sport: "football", colors: ["#004170", "#DA291C", "#FFFFFF"], pattern: "split" },
  { codes: ["MUN"], aliases: ["manchester united", "man united", "man utd"], sport: "football", colors: ["#DA291C", "#FBE122", "#111111"], pattern: "chevron" },
  { codes: ["TOT"], aliases: ["tottenham", "hotspur"], sport: "football", colors: ["#FFFFFF", "#132257", "#132257"], pattern: "sash" },
  { codes: ["JUV"], aliases: ["juventus"], sport: "football", colors: ["#111111", "#FFFFFF", "#D4AF37"], pattern: "stripes" },
  { codes: ["ATM"], aliases: ["atletico", "atlético"], sport: "football", colors: ["#CB3524", "#FFFFFF", "#272E61"], pattern: "stripes" },
  { codes: ["BVB"], aliases: ["dortmund", "borussia dortmund"], sport: "football", colors: ["#FDE100", "#111111", "#FDE100"], pattern: "hoops" },
  { codes: ["NAP"], aliases: ["napoli"], sport: "football", colors: ["#12A0D7", "#003C82", "#FFFFFF"], pattern: "ring" },
  { codes: ["NEW"], aliases: ["newcastle"], sport: "football", colors: ["#111111", "#FFFFFF", "#41B6E6"], pattern: "stripes" },
  { codes: ["AVL"], aliases: ["aston villa"], sport: "football", colors: ["#670E36", "#95BFE5", "#FEE505"], pattern: "halves" },
  { codes: ["LEV", "B04"], aliases: ["leverkusen"], sport: "football", colors: ["#E32221", "#111111", "#F5D033"], pattern: "sash" },

  // NBA / Basketball
  { codes: ["BOS"], aliases: ["celtics", "boston celtics"], sport: "basketball", colors: ["#007A33", "#FFFFFF", "#BA9653"], pattern: "ring" },
  { codes: ["LAL"], aliases: ["lakers", "los angeles lakers"], sport: "basketball", colors: ["#552583", "#FDB927", "#FFFFFF"], pattern: "sash" },
  { codes: ["GSW"], aliases: ["warriors", "golden state"], sport: "basketball", colors: ["#1D428A", "#FFC72C", "#FFFFFF"], pattern: "ring" },
  { codes: ["OKC"], aliases: ["thunder", "oklahoma city"], sport: "basketball", colors: ["#007AC1", "#EF3B24", "#FDBB30"], pattern: "chevron" },
  { codes: ["DEN"], aliases: ["nuggets", "denver nuggets"], sport: "basketball", colors: ["#0E2240", "#FEC524", "#8B2131"], pattern: "chevron" },
  { codes: ["NYK"], aliases: ["knicks", "new york knicks"], sport: "basketball", colors: ["#006BB6", "#F58426", "#FFFFFF"], pattern: "split" },
  { codes: ["MIA"], aliases: ["heat", "miami heat"], sport: "basketball", colors: ["#98002E", "#F9A01B", "#111111"], pattern: "sash" },
  { codes: ["DAL"], aliases: ["mavericks", "dallas mavericks"], sport: "basketball", colors: ["#00538C", "#002B5E", "#B8C4CA"], pattern: "chevron" },
  { codes: ["PHX"], aliases: ["suns", "phoenix suns"], sport: "basketball", colors: ["#1D1160", "#E56020", "#F9AD1B"], pattern: "sash" },
  { codes: ["PHI"], aliases: ["76ers", "sixers"], sport: "basketball", colors: ["#006BB6", "#ED174C", "#FFFFFF"], pattern: "ring" },
  { codes: ["CLE"], aliases: ["cavaliers", "cavs"], sport: "basketball", colors: ["#860038", "#FDBB30", "#041E42"], pattern: "sash" },
  { codes: ["MIN"], aliases: ["timberwolves"], sport: "basketball", colors: ["#0C2340", "#236192", "#78BE20"], pattern: "chevron" },
  { codes: ["MIL"], aliases: ["bucks", "milwaukee bucks"], sport: "basketball", colors: ["#00471B", "#EEE1C6", "#0077C0"], pattern: "halves" },

  // Motorsport / F1
  { codes: ["FER"], aliases: ["ferrari", "scuderia ferrari", "leclerc", "hamilton"], sport: "motorsport", colors: ["#DC0000", "#FFF200", "#111111"], pattern: "chevron" },
  { codes: ["RBR"], aliases: ["red bull", "verstappen"], sport: "motorsport", colors: ["#0600EF", "#DC0000", "#FFD300"], pattern: "sash" },
  { codes: ["MCL"], aliases: ["mclaren", "norris", "piastri"], sport: "motorsport", colors: ["#FF8000", "#111111", "#FFFFFF"], pattern: "chevron" },
  { codes: ["MER"], aliases: ["mercedes", "russell", "antonelli"], sport: "motorsport", colors: ["#00D2BE", "#111111", "#C0C0C0"], pattern: "split" },
  { codes: ["AMR"], aliases: ["aston martin", "alonso"], sport: "motorsport", colors: ["#006F62", "#CEDC00", "#FFFFFF"], pattern: "ring" },

  // Tennis
  { codes: ["ALC"], aliases: ["alcaraz", "carlos alcaraz"], sport: "tennis", colors: ["#AA151B", "#F1BF00", "#FFFFFF"], pattern: "hoops" },
  { codes: ["SIN"], aliases: ["sinner", "jannik sinner"], sport: "tennis", colors: ["#009246", "#FFFFFF", "#CE2B37"], pattern: "split" },
  { codes: ["DJO"], aliases: ["djokovic", "novak djokovic"], sport: "tennis", colors: ["#C6363C", "#0C4076", "#FFFFFF"], pattern: "hoops" },
  { codes: ["ZVE"], aliases: ["zverev"], sport: "tennis", colors: ["#111111", "#DD0000", "#FFCE00"], pattern: "hoops" },
  { codes: ["SWI"], aliases: ["swiatek"], sport: "tennis", colors: ["#FFFFFF", "#DC143C", "#DC143C"], pattern: "halves" },
  { codes: ["SAB"], aliases: ["sabalenka"], sport: "tennis", colors: ["#059669", "#111111", "#F59E0B"], pattern: "chevron" },

  // Combat / UFC / Esports
  { codes: ["TOP"], aliases: ["topuria"], sport: "esports", colors: ["#D91E2A", "#FFFFFF", "#111827"], pattern: "quarter" },
  { codes: ["VOL"], aliases: ["volkanovski"], sport: "esports", colors: ["#002B7F", "#FFD700", "#FFFFFF"], pattern: "chevron" },
  { codes: ["JON"], aliases: ["jon jones"], sport: "esports", colors: ["#111827", "#D4AF37", "#DC2626"], pattern: "ring" },
  { codes: ["PER"], aliases: ["pereira"], sport: "esports", colors: ["#009C3B", "#FFDF00", "#002776"], pattern: "sash" },
];

const FALLBACK_PALETTES: Array<{ colors: [string, string, string]; pattern: CrestPattern }> = [
  { colors: ["#1D4ED8", "#FFFFFF", "#0F172A"], pattern: "halves" },
  { colors: ["#DC2626", "#FFFFFF", "#1E293B"], pattern: "sash" },
  { colors: ["#059669", "#FFFFFF", "#064E3B"], pattern: "chevron" },
  { colors: ["#7C3AED", "#F8FAFC", "#F59E0B"], pattern: "ring" },
  { colors: ["#EA580C", "#111827", "#FFFFFF"], pattern: "stripes" },
  { colors: ["#0284C7", "#FDE047", "#0F172A"], pattern: "quarter" },
  { colors: ["#BE123C", "#F8FAFC", "#FDA4AF"], pattern: "split" },
  { colors: ["#0F766E", "#F8FAFC", "#14B8A6"], pattern: "hoops" },
];

function hashKey(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveCrestStyle(
  code: string,
  name: string | undefined,
  sport: Exclude<SportKey, "all"> | undefined
): { colors: [string, string, string]; pattern: CrestPattern; matched: boolean; sport?: Exclude<SportKey, "all"> } {
  const upperCode = code.trim().toUpperCase();
  const lowerName = (name ?? "").trim().toLowerCase();

  // Prefer name match when available (disambiguates shared 3-letter codes like MIL for Milan vs Bucks)
  if (lowerName) {
    const byName = CREST_PALETTE.find(
      (entry) =>
        (!sport || !entry.sport || entry.sport === sport) &&
        entry.aliases.some((alias) => lowerName.includes(alias))
    );
    if (byName) return { colors: byName.colors, pattern: byName.pattern, matched: true, sport: byName.sport };
  }

  const byCode = CREST_PALETTE.find(
    (entry) =>
      (!sport || !entry.sport || entry.sport === sport) &&
      entry.codes.includes(upperCode)
  );
  if (byCode) return { colors: byCode.colors, pattern: byCode.pattern, matched: true, sport: byCode.sport };

  const fallback = FALLBACK_PALETTES[hashKey(`${upperCode}:${lowerName}`) % FALLBACK_PALETTES.length];
  return { ...fallback, matched: false };
}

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

function CrestSvg({
  colors,
  pattern,
  size,
  uid,
}: {
  colors: [string, string, string];
  pattern: CrestPattern;
  size: number;
  uid: string;
}) {
  const [c1, c2, c3] = colors;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`crest-${uid}`}>
          <circle cx="12" cy="12" r="10.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#crest-${uid})`}>
        <rect x="0" y="0" width="24" height="24" fill={c1} />
        {pattern === "halves" && (
          <>
            <rect x="12" y="0" width="12" height="24" fill={c2} />
            <rect x="11" y="0" width="2" height="24" fill={c3} fillOpacity="0.9" />
          </>
        )}
        {pattern === "stripes" && (
          <>
            <rect x="4" y="0" width="4" height="24" fill={c2} />
            <rect x="12" y="0" width="4" height="24" fill={c2} />
            <rect x="20" y="0" width="4" height="24" fill={c2} />
            <circle cx="12" cy="12" r="3" fill={c3} />
          </>
        )}
        {pattern === "sash" && (
          <>
            <path d="M-2 20L20 -2L26 4L4 26Z" fill={c2} />
            <path d="M1 23L23 1" stroke={c3} strokeWidth="1.6" />
          </>
        )}
        {pattern === "hoops" && (
          <>
            <rect x="0" y="8" width="24" height="8" fill={c2} />
            <rect x="0" y="16" width="24" height="8" fill={c3} />
          </>
        )}
        {pattern === "chevron" && (
          <>
            <path d="M0 10L12 19L24 10V15L12 24L0 15Z" fill={c2} />
            <path d="M0 5L12 13.5L24 5V8.5L12 17L0 8.5Z" fill={c3} />
          </>
        )}
        {pattern === "split" && (
          <>
            <rect x="8.5" y="0" width="7" height="24" fill={c2} />
            <rect x="10.75" y="0" width="2.5" height="24" fill={c3} />
          </>
        )}
        {pattern === "ring" && (
          <>
            <circle cx="12" cy="12" r="7.5" fill="none" stroke={c2} strokeWidth="2.8" />
            <circle cx="12" cy="12" r="3.4" fill={c3} />
          </>
        )}
        {pattern === "quarter" && (
          <>
            <rect x="12" y="0" width="12" height="12" fill={c2} />
            <rect x="0" y="12" width="12" height="12" fill={c2} />
            <circle cx="12" cy="12" r="3.2" fill={c3} />
          </>
        )}
      </g>
      <circle cx="12" cy="12" r="10.5" stroke="rgba(15,23,42,0.18)" strokeWidth="1" />
    </svg>
  );
}

/**
 * Authentic Club & Team Identity Badge:
 * - Renders ESPN/official team logo <img> when `logo` is provided (with clean onError fallback).
 * - Otherwise renders a distinct, authentic multi-pattern geometric crest for known clubs/teams/athletes.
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
  const uid = React.useId().replace(/:/g, "");
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logo]);

  const crest = resolveCrestStyle(code, name || club.name, sport);
  const resolvedSport: Exclude<SportKey, "all"> = sport ?? crest.sport ?? club.sport ?? "football";
  const displayLabel = name || (showFullName ? club.name : club.code);
  const dotSize = Math.min(22, Math.max(14, size));
  const useRealLogo = Boolean(logo && !logoFailed);
  const useGeometricCrest = crest.matched || resolvedSport === "football";

  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 select-none ${className}`}>
      {useRealLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logo}
          alt={displayLabel}
          width={dotSize}
          height={dotSize}
          loading="lazy"
          decoding="async"
          onError={() => setLogoFailed(true)}
          className="shrink-0 rounded-full bg-[var(--surface-2)] object-contain p-[1px]"
          style={{ width: dotSize, height: dotSize }}
        />
      ) : useGeometricCrest ? (
        <CrestSvg colors={crest.colors} pattern={crest.pattern} size={dotSize} uid={uid} />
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
