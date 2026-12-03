import React from "react";
import type { SportKey } from "@/lib/types";

type Sport = Exclude<SportKey, "all">;

// Drawn on Feather's grid (24px, 2px round stroke) so they sit beside the UI icons.
const PATHS: Record<Sport, React.ReactNode> = {
  football: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8.4l3.4 2.5-1.3 4h-4.2l-1.3-4z" />
      <path d="M12 8.4V2M15.4 10.9l6.1-2M14.1 14.9l3.8 5.2M9.9 14.9l-3.8 5.2M8.6 10.9l-6.1-2" />
    </>
  ),
  basketball: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2v20M2 12h20" />
      <path d="M5.6 4.4c2.5 2 3.9 4.7 3.9 7.6s-1.4 5.6-3.9 7.6M18.4 4.4c-2.5 2-3.9 4.7-3.9 7.6s1.4 5.6 3.9 7.6" />
    </>
  ),
  tennis: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M2.2 10.2A10 10 0 0 0 10.2 2.2M13.8 21.8a10 10 0 0 1 8-8" />
    </>
  ),
  motorsport: (
    <>
      <path d="M5 22V3" />
      <path d="M5 3h14v10H5" />
      <path d="M5 3h4.7v5H5zM14.3 3H19v5h-4.7zM9.7 8h4.6v5H9.7z" fill="currentColor" />
    </>
  ),
  esports: (
    <>
      <path d="M8.5 17H15a4 4 0 0 0 4-4V8a5 5 0 0 0-5-5h-2a4 4 0 0 0-4 4v4" />
      <path d="M8 11h3.5a2 2 0 0 1 0 4H8a2 2 0 0 1-2-2v0a2 2 0 0 1 2-2z" />
      <path d="M9 17v4h8v-4" />
    </>
  ),
};

export function SportIcon({
  sport,
  size = 24,
  strokeWidth = 2,
  className = "",
  title,
}: {
  sport: Sport;
  size?: number;
  strokeWidth?: number;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {PATHS[sport]}
    </svg>
  );
}
