import React from "react";

import { TrendingDown, TrendingUp } from "./icons";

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

  const Trend = side === "yes" ? TrendingUp : TrendingDown;
  const iconBox = sm ? 22 : 26;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        priceCents !== undefined
          ? `Buy ${label} at ${priceCents} cents${stakeUsd ? `, $${stakeUsd} wins $${payout}` : ""}`
          : `Back ${label}`
      }
      className={`${side === "yes" ? "gloss-pill-yes" : "gloss-pill-no"} flex w-full items-center gap-2.5 rounded-xl text-left sm:rounded-2xl tabular-nums ${
        sm ? "min-h-11 px-2.5 py-1.5" : "min-h-12 px-2.5 py-2 sm:min-h-14 sm:px-3 sm:py-2.5"
      } ${className}`}
    >
      <span
        className="outcome-icon inline-flex shrink-0 items-center justify-center rounded-full"
        style={{ width: iconBox, height: iconBox }}
        aria-hidden="true"
      >
        <Trend size={sm ? 13 : 15} strokeWidth={2.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex w-full items-baseline justify-between gap-2 leading-tight">
          <span className={sm ? "text-[14px]" : "text-[15px] sm:text-[16px]"}>{label}</span>
          {priceCents !== undefined && (
            <span className={`font-bold ${sm ? "text-[15px]" : "text-[16px] sm:text-[18px]"}`}>{priceCents}¢</span>
          )}
        </span>
        {stakeUsd !== undefined && payout !== undefined && (
          <span className="mt-0.5 truncate text-[11.5px] leading-tight font-medium sm:text-[12px]">
            ${stakeUsd} wins <span className="font-bold">${payout}</span>
          </span>
        )}
      </span>
    </button>
  );
}
