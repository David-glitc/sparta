"use client";

import { useCallback, useState } from "react";
import { Send, X } from "@/components/icons";
import { playClickSound } from "@/lib/sound";

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  url: string;
}

type ShareNavigator = Navigator & { share?: (data: ShareData) => Promise<void> };

export function ShareSheet({ open, onClose, title, text, url }: ShareSheetProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = useCallback(async () => {
    playClickSound();
    if (typeof navigator === "undefined") return;
    const nav = navigator as ShareNavigator;
    try {
      if (typeof nav.share === "function") {
        await nav.share({ title, text, url });
        onClose();
        return;
      }
    } catch {
      // User cancelled or share failed — fall through to copy fallback.
    }
    // Fallback: copy URL to clipboard.
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => { setCopied(false); }, 1800);
    } catch {
      // Clipboard not available (e.g. insecure context).
    }
  }, [title, text, url, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center">
      <div className="gloss-card squircle-lg animate-fill-pop w-full max-w-md p-6 text-left">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-extrabold text-[var(--ink)]">Share</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Share via system share sheet"
          className="flex w-full items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-left text-[var(--ink)] transition hover:bg-[var(--surface-3)]"
        >
          <Send className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-sm font-semibold">Share link</span>
          {typeof navigator !== "undefined" && typeof navigator.share === "function" ? (
            <span className="text-xs text-[var(--muted)]">opens system share sheet</span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Copy link to clipboard"
          className={`flex w-full items-center gap-2.5 rounded-full border px-4 py-3 text-left text-[var(--ink)] transition ${
            copied
              ? "bg-[var(--yes-soft)] border-[var(--yes)] text-[var(--yes-ink)]"
              : "bg-[var(--surface-2)] border-[var(--border)] hover:bg-[var(--surface-3)]"
          }`}
        >
          <Send className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-sm font-semibold">
            {copied ? "Copied!" : "Copy link"}
          </span>
        </button>

        <p className="mt-4 text-[11px] leading-relaxed text-[var(--faint)]">
          {text}
        </p>
        <p className="text-[10px] text-[var(--faint)] break-all">{url}</p>
      </div>
    </div>
  );
}
