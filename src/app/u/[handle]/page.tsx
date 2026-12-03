import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Award, CheckCircle, EyeOff, Share2, Star, TrendingUp, Users } from "@/components/icons";
import { getSpartaState } from "@/lib/store";
import { SpartaLogo } from "@/components/SpartaLogo";
import { ReferralCopyBox } from "@/components/ReferralCopyBox";
import { ProfileCopyButton } from "@/components/ProfileCopyButton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const clean = decodeURIComponent(handle).replace(/^@/, "");
  return {
    title: `@${clean} on SPARTA — Trade the Game`,
    description: `Follow @${clean}'s live sports takes, markets, and accuracy on SPARTA. Join with @${clean}'s referral link for 1-click USDC & SOL predictions.`,
    openGraph: {
      title: `@${clean} · SPARTA Creator & Trader`,
      description: `Back @${clean}'s live sports markets in 1 click. Powered by World on Solana.`,
    },
    twitter: {
      card: "summary_large_image",
      title: `@${clean} on SPARTA`,
      description: `Live sports markets, statistical edge signals, and 0.1% creator rewards.`,
    },
  };
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const clean = decodeURIComponent(handle).replace(/^@/, "");
  const state = getSpartaState();

  const userMarkets = state.markets.filter(
    (m) => m.creatorHandle.toLowerCase() === clean.toLowerCase()
  );
  const userPosts = state.posts.filter(
    (p) => p.authorHandle.toLowerCase() === clean.toLowerCase()
  );
  const totalVol = userMarkets.reduce((s, m) => s + m.totalVolume, 0);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sparta.kierkegaard.space";
  const referralUrl = `${siteUrl}/app?ref=${encodeURIComponent(clean)}`;

  const followers = clean === "touchline" ? "14.2k" : clean === "xg_oracle" ? "28.9k" : "1.8k";
  const brier = clean === "xg_oracle" ? "0.119" : clean === "touchline" ? "0.142" : "0.165";

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <SpartaLogo size={34} subtitle="Public Profile" />
          </Link>
          <Link
            href={`/app?ref=${encodeURIComponent(clean)}`}
            className="gloss-cta rounded-full px-4 py-2 text-xs font-bold"
          >
            Open Live Feed →
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {/* Profile Header Card */}
        <section className="gloss-card squircle-lg p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)] text-xl font-extrabold text-white shadow-md">
                {clean.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-2xl font-extrabold text-[var(--ink)]">
                  <span>@{clean}</span>
                  <CheckCircle className="h-5 w-5 text-[var(--accent)]" />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-semibold text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {followers} followers
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--yes)]">
                    <EyeOff className="h-3.5 w-3.5" /> Winnings &amp; balance private
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
            <ProfileCopyButton leaderHandle={clean} />
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(
                `Backing live sports takes with @${clean} on SPARTA. 1-click USDC & SOL fills →`
              )}&url=${encodeURIComponent(referralUrl)}`}
              target="_blank"
              rel="noreferrer"
              className="gloss-card inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-[var(--ink)]"
            >
              <Share2 className="h-3.5 w-3.5 text-[var(--accent)]" />
              Share Profile on X
            </a>
            </div>
          </div>

          {/* Public Record Metrics */}
          <div className="mt-6 grid grid-cols-3 gap-3 tabular-nums">
            <div className="gloss-surface squircle-sm p-3.5">
              <div className="text-[11px] font-bold text-[var(--muted)]">Markets Volume</div>
              <div className="mt-1 text-xl font-extrabold text-[var(--ink)]">
                ${(totalVol / 1000).toFixed(1)}k
              </div>
            </div>
            <div className="gloss-surface squircle-sm p-3.5">
              <div className="text-[11px] font-bold text-[var(--muted)]">Calibration (Brier)</div>
              <div className="mt-1 text-xl font-extrabold text-[var(--accent)]">{brier}</div>
            </div>
            <div className="gloss-surface squircle-sm p-3.5">
              <div className="text-[11px] font-bold text-[var(--muted)]">Creator Tier</div>
              <div className="mt-1 inline-flex items-center gap-1 text-xl font-extrabold text-[var(--gold)]">
                <Award className="h-4 w-4" /> 0.1%
              </div>
            </div>
          </div>
        </section>

        {/* Shareable Referral Card */}
        <section className="gloss-card squircle-lg p-6">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <Star className="h-4 w-4" /> Referral Program
          </div>
          <h2 className="mt-1.5 text-xl font-extrabold text-[var(--ink)]">
            Invite friends with @{clean}&apos;s link
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-2)]">
            Share this profile or link on X—every preview renders a live dynamic OG card, and
            referrals earn bonus Season 0 points + fee rebates.
          </p>
          <ReferralCopyBox referralUrl={referralUrl} />
        </section>

        {/* Markets Created */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            <TrendingUp className="h-3.5 w-3.5 text-[var(--accent)]" />
            Markets Created ({userMarkets.length})
          </h2>
          {userMarkets.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {userMarkets.map((m) => (
                <Link
                  key={m.id}
                  href={`/app?ref=${encodeURIComponent(clean)}`}
                  className="gloss-card squircle-md p-4"
                >
                  <div className="text-xs font-bold text-[var(--muted)]">{m.league}</div>
                  <div className="mt-1 text-sm font-bold text-[var(--ink)]">{m.question}</div>
                  <div className="mt-3 flex items-center justify-between text-xs font-bold tabular-nums">
                    <span className="text-[var(--yes)]">YES {Math.round(m.yesPrice * 100)}¢</span>
                    <span className="text-[var(--muted)]">Vol ${(m.volume24h / 1000).toFixed(1)}k</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="gloss-surface squircle-md p-5 text-xs font-medium text-[var(--muted)]">
              No public markets created yet by @{clean}.
            </div>
          )}
        </section>

        {/* Public Takes */}
        {userPosts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Recent Public Takes ({userPosts.length})
            </h2>
            {userPosts.map((p) => (
              <div key={p.id} className="gloss-card squircle-md p-4">
                <p className="text-sm text-[var(--ink)]">{p.body}</p>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
