"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle as BadgeCheck } from "@/components/icons";
import { PackAvatar } from "./AvatarPacks";

interface UserHoverCardProps {
  handle: string;
  displayName: string;
  avatarUrl?: string;
  tier?: string;
  brierScore?: number;
  children: React.ReactNode;
}

function packFor(handle: string): string {
  const packs = ["cobalt", "emerald", "gold", "crimson"];
  let h = 0;
  for (let i = 0; i < handle.length; i++) h = (h * 31 + handle.charCodeAt(i)) >>> 0;
  return packs[h % packs.length] ?? "cobalt";
}

export function UserHoverCard({
  handle,
  displayName,
  avatarUrl,
  tier = "Verified",
  brierScore,
  children,
}: UserHoverCardProps) {
  const [open, setOpen] = useState(false);
  const cleanHandle = handle.replace(/^@/, "");

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => { setOpen(true); }}
      onMouseLeave={() => { setOpen(false); }}
    >
      {children}
      {open && (
        <div
          className="absolute top-full left-0 z-50 mt-2 w-64 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xl"
          onMouseEnter={() => { setOpen(true); }}
          onMouseLeave={() => { setOpen(false); }}
        >
          <div className="flex items-start justify-between gap-2">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-11 w-11 rounded-full object-cover ring-1 ring-[var(--border)]"
              />
            ) : (
              <PackAvatar packId={packFor(cleanHandle)} size={44} />
            )}
            <Link
              href={`/u/${encodeURIComponent(cleanHandle)}`}
              className="rounded-full bg-[var(--ink)] px-3 py-1 text-[11px] font-bold text-[var(--surface)] transition hover:opacity-90"
            >
              View Profile
            </Link>
          </div>
          <div className="mt-2.5">
            <div className="flex items-center gap-1 text-sm font-extrabold text-[var(--ink)]">
              <span className="truncate">{displayName}</span>
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            </div>
            <div className="text-xs font-medium text-[var(--muted)]">@{cleanHandle}</div>
          </div>
          <div className="mt-2.5 flex items-center gap-2 border-t border-[var(--border)] pt-2 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[var(--ink-2)]">
              {tier}
            </span>
            {typeof brierScore === "number" && (
              <span>Brier {brierScore.toFixed(2)}</span>
            )}
          </div>
        </div>
      )}
    </span>
  );
}
