import React from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "@/components/icons";
import { SpartaLogo } from "@/components/SpartaLogo";

export const metadata = {
  title: "PM-AMM Whitepaper · SPARTA",
  description: "SPARTA Dynamic PM-AMM: A Score-Invariant Gaussian Automated Market Maker for Live Sports Creator Venues.",
};

export default function WhitepaperPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--ink)]">
      <header className="flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--border-strong)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <SpartaLogo size={24} />
          <span className="hidden text-xs font-extrabold tracking-wider text-[var(--muted)] uppercase sm:inline">
            PM-AMM Whitepaper
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/deck"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--border-strong)]"
          >
            Pitch Deck
          </Link>
          <a
            href="/docs/SPARTA-PM-AMM-Whitepaper.pdf"
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:brightness-110"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 sm:p-6">
        <div className="flex-1 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <iframe
            src="/docs/SPARTA-PM-AMM-Whitepaper.pdf"
            title="SPARTA Dynamic PM-AMM Whitepaper"
            className="h-[calc(100vh-7rem)] w-full border-0"
          />
        </div>
      </main>
    </div>
  );
}
