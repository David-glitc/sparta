import React from "react";

/**
 * One YES or NO choice. Shows the side, the price, and what the stake pays if right,
 * so a first-timer can read the bet without knowing what a share is.
 */
export function OutcomeButton({
  side,
  priceCents,
  stakeUsd,
  onClick,
  size = "md",
  className = "",
}: {
  side: "yes" | "no";
  priceCents?: number;
  stakeUsd?: number;
  onClick: () => void;
  size?: "sm" | "md";
  className?: string;
}) {
  const label = side === "yes" ? "Yes" : "No";
  const payout =
    stakeUsd && priceCents ? Math.round(stakeUsd / Math.max(0.05, priceCents / 100)) : undefined;
  const sm = size === "sm";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        priceCents !== undefined
          ? `Buy ${label} at ${priceCents} cents${stakeUsd ? `, $${stakeUsd} pays $${payout}` : ""}`
          : `Back ${label}`
      }
      className={`${side === "yes" ? "gloss-pill-yes" : "gloss-pill-no"} flex w-full flex-col justify-center rounded-xl text-left sm:rounded-2xl tabular-nums ${
        sm ? "min-h-11 px-3 py-1.5" : "min-h-12 px-3 py-2 sm:min-h-14 sm:px-3.5 sm:py-2.5"
      } ${className}`}
    >
      <span className="flex w-full items-baseline justify-between gap-2 leading-tight">
        <span className={sm ? "text-[14px]" : "text-[14px] sm:text-[15px]"}>{label}</span>
        {priceCents !== undefined && (
          <span className={sm ? "text-[15px]" : "text-[15px] sm:text-[17px]"}>{priceCents}¢</span>
        )}
      </span>
      {stakeUsd !== undefined && payout !== undefined && (
        <span className="mt-0.5 truncate text-[11px] font-medium sm:text-[12px] leading-tight opacity-80">
          ${stakeUsd} pays ${payout}
        </span>
      )}
    </button>
  );
}
