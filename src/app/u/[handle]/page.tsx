import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, DollarSign as Coins, Heart, MessageCircle, TrendingUp } from "@/components/icons";
import { SpartaLogo } from "@/components/SpartaLogo";
import { ProfileCopyButton } from "@/components/ProfileCopyButton";
import { ReferralCopyBox } from "@/components/ReferralCopyBox";
import { ClubPlayerCards } from "@/components/ClubPlayerCards";
import { fetchPostsFromD1, fetchProfileFromD1 } from "@/lib/d1";
import { getSpartaState } from "@/lib/store";
import type { SocialPost } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle: rawHandle } = await params;
  const handle = decodeURIComponent(rawHandle).replace(/^@/, "").toLowerCase();
  const [d1Profile, d1Posts] = await Promise.all([
    fetchProfileFromD1(handle),
    fetchPostsFromD1(),
  ]);
  const state = getSpartaState();

  // Merge D1 posts + server state posts for this handle without duplicates
  const seenPostIds = new Set<string>();
  const userPosts: SocialPost[] = [];
  for (const r of d1Posts) {
    if (r.author_handle.toLowerCase() !== handle) continue;
    seenPostIds.add(r.id);
    let tagged: string[] = [];
    try {
      tagged = JSON.parse(r.tagged_markets || "[]");
    } catch {
      tagged = [];
    }
    userPosts.push({
      id: r.id,
      authorHandle: r.author_handle,
      authorName: r.author_name,
      authorTier: "Verified",
      brierScore: 0.16,
      body: r.body,
      taggedMarketIds: tagged,
      likes: r.likes ?? 0,
      replies: 0,
      createdAt: r.created_at,
    });
  }
  for (const p of state.posts) {
    if (p.authorHandle.toLowerCase() === handle && !seenPostIds.has(p.id)) {
      userPosts.push(p);
    }
  }

  const userMarkets = state.markets.filter(
    (m) => m.creatorHandle.toLowerCase() === handle
  );
  const userAccruals = state.accruals.filter(
    (a) => a.creatorHandle.toLowerCase() === handle
  );

  const creatorVolumeUsd = Math.max(
    userMarkets.reduce((sum, m) => sum + (m.volume24h ?? 0), 0),
    userAccruals.reduce((sum, a) => sum + (a.takerVolumeUsd ?? 0), 0)
  );
  const creatorFeesUsd = userAccruals.reduce((sum, a) => sum + (a.accruedUsd ?? 0), 0);
  const totalLikes = userPosts.reduce((sum, p) => sum + (p.likes ?? 0), 0);

  const displayName =
    d1Profile?.display_name || userPosts[0]?.authorName || handle;
  const bio =
    d1Profile?.bio || "Live sports predictor on SPARTA.";
  const avatarUrl = d1Profile?.avatar_url || "/avatars/av-1.jpg";
  let clubs: string[] = [];
  let players: string[] = [];
  try {
    clubs = d1Profile?.favorite_clubs ? JSON.parse(d1Profile.favorite_clubs) : [];
    players = d1Profile?.favorite_players ? JSON.parse(d1Profile.favorite_players) : [];
  } catch {
    clubs = [];
    players = [];
  }
  const referralCode =
    d1Profile?.referral_code || `SPARTA-${handle.toUpperCase().slice(0, 8)}`;
  const referralUrl = `https://sparta.kierkegaard.space/u/${encodeURIComponent(handle)}?ref=${encodeURIComponent(referralCode)}`;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4">
          <Link
            href="/app"
            className="gloss-surface inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <Link href="/">
            <SpartaLogo size={28} />
          </Link>
          <Link
            href="/app/profile"
            className="gloss-cta rounded-xl px-3.5 py-1.5 text-xs font-extrabold"
          >
            My Profile
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] space-y-4 px-4 py-6 pb-20">
        {/* Profile Banner & Identity Header */}
        <section className="gloss-card overflow-hidden rounded-2xl">
          <div
            className="h-28 w-full sm:h-32"
            style={{
              backgroundImage: "linear-gradient(120deg, #0F172A 0%, #1E293B 55%, #172554 100%)",
            }}
          />
          <div className="px-5 pb-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="-mt-10 h-20 w-20 shrink-0 rounded-full border-4 border-[var(--surface)] bg-[var(--surface-2)] object-cover"
                />
                <div className="pb-0.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                    {displayName}
                  </h1>
                  <div className="text-xs font-semibold text-[var(--muted)]">
                    @{handle} · Public Predictor Profile
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/app"
                  className="gloss-cta rounded-xl px-5 py-2 text-xs font-extrabold"
                >
                  Follow
                </Link>
                <ProfileCopyButton leaderHandle={handle} />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[var(--muted)] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--yes)]" />
                {userPosts.length} take{userPosts.length === 1 ? "" : "s"} · {totalLikes} likes
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--gold)]">
                <Coins className="h-3.5 w-3.5" />
                {userMarkets.length} market{userMarkets.length === 1 ? "" : "s"} · $
                {creatorVolumeUsd >= 1000
                  ? `${(creatorVolumeUsd / 1000).toFixed(1)}k`
                  : creatorVolumeUsd.toFixed(0)}{" "}
                creator vol
              </span>
              {creatorFeesUsd > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[var(--yes-ink)]">
                  +${creatorFeesUsd.toFixed(2)} creator fees
                </span>
              )}
            </div>

            <p className="mt-2.5 max-w-2xl text-xs font-medium leading-relaxed text-[var(--ink-2)]">
              {bio}
            </p>

            {(clubs.length > 0 || players.length > 0) && (
              <div className="mt-4 border-t border-[var(--border)] pt-4">
                <ClubPlayerCards clubs={clubs} players={players} />
              </div>
            )}
          </div>
        </section>

        {/* 2-Column Server-Backed Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="gloss-card rounded-2xl p-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Creator Summary
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Markets</div>
                  <div className="mt-1 text-lg font-extrabold text-[var(--ink)]">{userMarkets.length}</div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Creator Vol</div>
                  <div className="mt-1 text-lg font-extrabold text-[var(--ink)]">
                    ${creatorVolumeUsd >= 1000 ? `${(creatorVolumeUsd / 1000).toFixed(1)}k` : creatorVolumeUsd.toFixed(0)}
                  </div>
                </div>
              </div>
              {userMarkets.length > 0 && (
                <div className="mt-3 divide-y divide-[var(--border)]">
                  {userMarkets.slice(0, 4).map((mk) => (
                    <Link
                      key={mk.id}
                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs transition hover:opacity-80"
                    >
                      <span className="truncate font-bold text-[var(--ink)]">{mk.question}</span>
                      <span className="shrink-0 font-extrabold text-[var(--yes-ink)] tabular-nums">
                        {Math.round(mk.yesPrice * 100)}¢
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="gloss-card rounded-2xl p-4">
              <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[var(--muted)]">
                Invite &amp; Fee Rebate Link
              </div>
              <ReferralCopyBox referralUrl={referralUrl} />
            </div>
          </div>

          <section className="gloss-card rounded-2xl p-4 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-sm font-extrabold text-[var(--ink)]">
                Recent Takes ({userPosts.length})
              </h2>
              <span className="text-[11px] font-bold text-[var(--muted)]">
                99% net tips · 1% daily fee
              </span>
            </div>

            {userPosts.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {userPosts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/app/post/${encodeURIComponent(post.id)}`}
                    className="block rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 transition hover:border-[var(--accent)]/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ink)]">
                        @{post.authorHandle}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)]" />
                    </div>
                    <p className="mt-1.5 text-xs font-medium leading-relaxed text-[var(--ink-2)]">
                      {post.body}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-bold text-[var(--muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="h-3 w-3" /> {post.likes}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="h-3 w-3" /> {post.replies}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center text-xs font-semibold text-[var(--muted)]">
                No public posts yet. Check back on match day.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
