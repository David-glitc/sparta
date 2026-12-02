import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Flame, Trophy } from "lucide-react";
import { SpartaLogo } from "@/components/SpartaLogo";
import { ReferralCopyBox } from "@/components/ReferralCopyBox";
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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 bg-[var(--bg)]/85 shadow-[0_1px_0_var(--border)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link
            href="/app"
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <Link href="/">
            <SpartaLogo size={28} />
          </Link>
          <Link
            href="/app/profile"
            className="gloss-surface rounded-full px-3 py-1.5 text-xs font-bold text-[var(--accent)]"
          >
            My Profile
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6 pb-20">
        {/* Bento Profile Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="gloss-card squircle-lg space-y-4 p-5 lg:col-span-7">
            <div className="flex items-center gap-4">
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-16 w-16 rounded-full object-cover ring-2 ring-[var(--accent)]/35"
              />
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
                  {displayName}
                </h1>
                <div className="text-xs font-bold text-[var(--muted)]">
                  @{handle} · Winnings Private
                </div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--ink-2)]">{bio}</p>

            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Win Rate</div>
                <div className="mt-0.5 text-base font-extrabold text-[var(--ink)]">{seeded.winRate}</div>
              </div>
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">30d ROI</div>
                <div className="mt-0.5 text-base font-extrabold text-[var(--yes)]">{seeded.roi30d}</div>
              </div>
              <div className="gloss-surface squircle-sm p-3">
                <div className="text-[10px] font-bold uppercase text-[var(--muted)]">Creator Vol</div>
                <div className="mt-0.5 text-base font-extrabold text-[var(--gold)]">{seeded.volume}</div>
              </div>
            </div>
          </section>

          <section className="gloss-card squircle-lg flex flex-col justify-between space-y-4 p-5 lg:col-span-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Clubs
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(clubs.length ? clubs : seeded.clubs).map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Favorite Players
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(players.length ? players : seeded.players).map((pl) => (
                  <span
                    key={pl}
                    className="rounded-full bg-[var(--surface-2)] px-3 py-1 text-xs font-bold text-[var(--ink)]"
                  >
                    {pl}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <ReferralCopyBox referralUrl={referralUrl} />
            </div>
          </section>
        </div>

        {/* Recent Calls / Takes */}
        <section className="gloss-card squircle-lg divide-y divide-[var(--border)] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--muted)]">
              <Flame className="h-3.5 w-3.5 text-[var(--gold)]" />
              Recent Takes &amp; Calls
            </span>
            <Link
              href="/app?tab=leaderboard"
              className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]"
            >
              <Trophy className="h-3.5 w-3.5" /> Leaderboard
            </Link>
          </div>
          {(userPosts.length > 0 ? userPosts : state.posts.slice(0, 3)).map((p) => (
            <Link
              key={p.id}
              href={`/app/post/${encodeURIComponent(p.id)}`}
              className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-[var(--surface-2)]/40"
            >
              <p className="text-sm font-medium text-[var(--ink)]">{p.body}</p>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            </Link>
          ))}
        </section>
      </main>
    </div>
  );
}
