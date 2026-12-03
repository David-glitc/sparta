import React from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "@/components/icons";
import { SpartaLogo } from "@/components/SpartaLogo";

export const metadata = {
  title: "Pitch Deck · SPARTA",
  description: "SPARTA — Live Sports Prediction Venue & Dynamic PM-AMM Pitch Deck.",
};

export default function DeckPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#090B11] text-white">
      <header className="flex h-14 items-center justify-between border-b border-white/10 bg-[#0D1019] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
          <SpartaLogo size={24} />
          <span className="hidden text-xs font-extrabold tracking-wider text-slate-300 uppercase sm:inline">
            Pitch Deck
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/whitepaper"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            Whitepaper
          </Link>
          <a
            href="/docs/SPARTA-Pitch-Deck.pdf"
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4F7DF3] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </a>
        </div>
      </header>

      <main className="flex-1">
        <iframe
          src="/docs/SPARTA-Pitch-Deck.html"
          title="SPARTA Pitch Deck"
          className="h-[calc(100vh-3.5rem)] w-full border-0"
        />
      </main>
    </div>
  );
}
