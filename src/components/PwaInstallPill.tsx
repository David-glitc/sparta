"use client";

import React, { useEffect, useState } from "react";
import { Download, X } from "@/components/icons";
import { playClickSound } from "@/lib/sound";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallPill({ compact = false }: { compact?: boolean }) {
  const [promptEvt, setPromptEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosGuide, setIosGuide] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => { window.removeEventListener("beforeinstallprompt", onBeforeInstall); };
  }, []);

  if (installed || dismissed) return null;

  const handleInstall = async () => {
    playClickSound();
    if (promptEvt) {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      setPromptEvt(null);
    } else {
      setIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className={`inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] font-extrabold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-white ${
          compact ? "px-2.5 py-1 text-[11px]" : "px-3.5 py-1.5 text-xs"
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>{compact ? "Install" : "Install App"}</span>
      </button>

      {iosGuide && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 backdrop-blur-sm sm:items-center">
          <div className="gloss-card squircle-lg animate-fill-pop relative w-full max-w-sm p-5 text-left">
            <button
              type="button"
              onClick={() => {
                setIosGuide(false);
                setDismissed(true);
              }}
              className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="text-sm font-extrabold text-[var(--ink)]">Install SPARTA on Home Screen</div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-2)]">
              Tap your browser&apos;s <strong>Share</strong> icon (or menu <strong>⋮</strong>) and choose{" "}
              <strong>Add to Home Screen</strong> for instant 1-tap full-screen access.
            </p>
            <button
              type="button"
              onClick={() => { setIosGuide(false); }}
              className="gloss-cta mt-4 w-full rounded-full py-2.5 text-xs font-extrabold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
