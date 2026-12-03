import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Calendar, Coins, TrendingUp } from "lucide-react";
import { SpartaLogo } from "@/components/SpartaLogo";
import { ReferralCopyBox } from "@/components/ReferralCopyBox";
import { EquityCurveChart } from "@/components/EquityCurveChart";
import { fetchProfileFromD1 } from "@/lib/d1";
import { getSpartaState } from "@/lib/store";

export const dynamic = "force-dynamic";

const SEEDED_PUBLIC_PROFILES: Record<
  string,
  {
    displayName: string;
    bio: string;
    avatarUrl: string;
    clubs: string[];
    players: string[];
    winRate: string;
    roi30d: string;
    volume: string;
    followers: string;
    following: string;
    equityUsd: number;
    tipsEarnedUsd: number;
  }
> = {
  touchline: {
    displayName: "Touchline Tactics",
    bio: "Champions League & Premier League press-trap breakdowns. Live xG spots & 0.1% creator markets.",
    avatarUrl: "/avatars/av-2.jpg",
    clubs: ["Arsenal", "Real Madrid"],
    players: ["Bukayo Saka", "Jude Bellingham"],
    winRate: "71%",
    roi30d: "+112.6%",
    volume: "$394k",
    followers: "4.8k",
    following: "118",
    equityUsd: 18420.5,
    tipsEarnedUsd: 642.0,
  },
  xg_oracle: {
    displayName: "Tactical Lens",
    bio: "Quantitative football & NBA expected-value trader. Posting live model edges before kick-off.",
    avatarUrl: "/avatars/av-1.jpg",
    clubs: ["Manchester City", "Boston Celtics"],
    players: ["Erling Haaland", "Jayson Tatum"],
    winRate: "74%",
    roi30d: "+148.2%",
    volume: "$482k",
    followers: "6.2k",
    following: "84",
    equityUsd: 24910.0,
    tipsEarnedUsd: 894.5,
  },
  courtside_maya: {
    displayName: "Maya Lin",
    bio: "NBA Q4 closing-lineup analytics & ATP hardcourt serves. Back your reads publicly, keep P&L private.",
    avatarUrl: "/avatars/av-3.jpg",
    clubs: ["Boston Celtics", "Los Angeles Lakers"],
    players: ["Jayson Tatum", "Carlos Alcaraz"],
    winRate: "68%",
    roi30d: "+89.4%",
    volume: "$268k",
    followers: "3.1k",
    following: "142",
    equityUsd: 12840.25,
    tipsEarnedUsd: 418.0,
  },
};

export default async function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle: rawHandle } = await params;
  const handle = decodeURIComponent(rawHandle).replace(/^@/, "").toLowerCase();
  const [d1Profile, state] = [await fetchProfileFromD1(handle), getSpartaState()];
  const seeded = SEEDED_PUBLIC_PROFILES[handle] ?? {
    displayName: handle,
    bio: "Live sports predictor on SPARTA. Trading Football, NBA, Formula 1, Tennis & UFC.",
    avatarUrl: "/avatars/av-4.jpg",
    clubs: ["Arsenal", "Scuderia Ferrari"],
    players: ["Bukayo Saka", "Lewis Hamilton"],
    winRate: "66%",
    roi30d: "+74.1%",
    volume: "$124k",
    followers: "840",
    following: "62",
    equityUsd: 6420.0,
    tipsEarnedUsd: 196.0,
  };

  const displayName = d1Profile?.display_name || seeded.displayName;
  const bio = d1Profile?.bio || seeded.bio;
  const avatarUrl = d1Profile?.avatar_url || seeded.avatarUrl;
  const clubs: string[] = d1Profile
    ? JSON.parse(d1Profile.favorite_clubs || "[]")
    : seeded.clubs;
  const players: string[] = d1Profile
    ? JSON.parse(d1Profile.favorite_players || "[]")
    : seeded.players;
  const referralCode =
    d1Profile?.referral_code || `SPARTA-${handle.toUpperCase().slice(0, 8)}`;

  const userPosts = state.posts.filter((p) => p.authorHandle.toLowerCase() === handle);
  const referralUrl = `https://sparta.kierkegaard.space/u/${encodeURIComponent(handle)}?ref=${encodeURIComponent(referralCode)}`;

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#0C1220] dark:bg-[#080A10] dark:text-white">
      <header className="sticky top-0 z-40 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-xl dark:border-[#1E2332] dark:bg-[#0D1018]/95">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-4">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-[#F3F5FA] px-3 py-1.5 text-xs font-extrabold text-[#0C1220] transition hover:bg-[#E4E7EC] dark:border-[#232A3E] dark:bg-[#141824] dark:text-white dark:hover:bg-[#1E2436]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <Link href="/">
            <SpartaLogo size={28} />
          </Link>
          <Link
            href="/app/profile"
            className="rounded-xl bg-[#4F7DF3] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
          >
            My Profile
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] space-y-4 px-4 py-6 pb-20">
        {/* Solid fomo.family-style Banner & Identity Header */}
        <section className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
          <div
            className="h-28 w-full sm:h-32"
            style={{
              backgroundImage: "linear-gradient(120deg, #131826 0%, #1B2338 55%, #161C2C 100%)",
            }}
          />
          <div className="px-5 pb-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-end gap-4">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="-mt-10 h-20 w-20 shrink-0 rounded-full border-4 border-white bg-[#11141E] object-cover dark:border-[#11141E]"
                />
                <div className="pb-0.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-[#0C1220] dark:text-white">
                    {displayName}
                  </h1>
                  <div className="text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
                    @{handle} · Public Predictor Profile
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-4 text-center tabular-nums">
                  <div>
                    <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">{seeded.following}</div>
                    <div className="text-[11px] font-semibold text-[#6C778C] dark:text-[#7E879E]">Following</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#0C1220] dark:text-white">{seeded.followers}</div>
                    <div className="text-[11px] font-semibold text-[#6C778C] dark:text-[#7E879E]">Followers</div>
                  </div>
                </div>
                <Link
                  href="/app"
                  className="rounded-xl bg-[#4F7DF3] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#3B6AE6]"
                >
                  Follow
                </Link>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
              <span className="inline-flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-[#10D87E]" /> {seeded.winRate} win rate · {seeded.roi30d} 30d ROI
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#B76E00] dark:text-[#F5B23B]">
                <Coins className="h-3.5 w-3.5" /> ${seeded.tipsEarnedUsd.toFixed(2)} tipped · {seeded.volume} creator vol
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Joined Sep 2026
              </span>
            </div>

            <p className="mt-2.5 max-w-2xl text-xs font-medium leading-relaxed text-[#3D485C] dark:text-[#A9B3C9]">
              {bio}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(clubs.length ? clubs : seeded.clubs).map((c) => (
                <span
                  key={c}
                  className="rounded-lg bg-[#EDF1F8] px-2.5 py-1 text-[11px] font-bold text-[#0C1220] dark:bg-[#191F30] dark:text-[#E2E8F0]"
                >
                  {c}
                </span>
              ))}
              {(players.length ? players : seeded.players).map((p) => (
                <span
                  key={p}
                  className="rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-bold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 2-Column Solid Command Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <EquityCurveChart
              currentValueUsd={seeded.equityUsd}
              subtitle="Verified creator performance"
            />
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
              <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#6C778C] dark:text-[#7E879E]">
                Invite &amp; Fee Rebate Link
              </div>
              <ReferralCopyBox referralUrl={referralUrl} />
            </div>
          </div>

          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-sm lg:col-span-7 dark:border-[#1E2332] dark:bg-[#11141E] dark:shadow-none">
            <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3 dark:border-[#1E2332]">
              <h2 className="text-sm font-extrabold text-[#0C1220] dark:text-white">
                Recent Takes &amp; Post Earnings
              </h2>
              <span className="text-[11px] font-bold text-[#6C778C] dark:text-[#7E879E]">
                99% net tips · 1% daily fee
              </span>
            </div>

            {userPosts.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {userPosts.map((post, idx) => {
                  const postTips = 42 + idx * 28 + Math.round(post.likes * 0.45);
                  const postCreatorEarn = Number((postTips * 0.34).toFixed(2));
                  return (
                    <Link
                      key={post.id}
                      href={`/app/post/${encodeURIComponent(post.id)}`}
                      className="block rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5 transition hover:border-[#4F7DF3]/50 dark:border-[#1E2332] dark:bg-[#0B0D14]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0C1220] dark:text-white">
                          @{post.authorHandle}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#6C778C]" />
                      </div>
                      <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#3D485C] dark:text-[#CBD5E1]">
                        {post.body}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF4DE] px-2.5 py-1 text-[11px] font-extrabold text-[#B76E00] dark:bg-[#2A200D] dark:text-[#F5B23B]">
                          <Coins className="h-3 w-3" /> ${postTips.toFixed(2)} tipped
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6F7EF] px-2.5 py-1 text-[11px] font-extrabold text-[#008A4F] dark:bg-[#0E2A22] dark:text-[#10D87E]">
                          +${postCreatorEarn.toFixed(2)} earned
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="py-10 text-center text-xs font-semibold text-[#6C778C] dark:text-[#7E879E]">
                No public posts yet. Check back on match day.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
