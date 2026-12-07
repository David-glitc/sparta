"use client";

import React from "react";
import { playClickSound } from "@/lib/sound";

export interface SettingsToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  tone?: "emerald" | "cobalt";
  disabled?: boolean;
  icon?: React.ReactNode;
}

export function SettingsToggle({
  checked,
  onChange,
  label,
  description,
  tone = "cobalt",
  disabled = false,
  icon,
}: SettingsToggleProps) {
  const activeTrack =
    tone === "emerald" ? "bg-[var(--yes)]" : "bg-[var(--accent)]";

  return (
    <div className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
          {icon ? (
            <span className="inline-flex shrink-0 text-[var(--muted)]">{icon}</span>
          ) : null}
          <span className="truncate">{label}</span>
        </div>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">
            {description}
          </p>
        ) : null}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          playClickSound();
          onChange(!checked);
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 ${
          checked
            ? activeTrack
            : "bg-[var(--surface-3)] ring-1 ring-inset ring-[var(--border)]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
