"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Coins,
  EyeOff,
  Heart,
  MessageCircle,
  Moon,
  Repeat2,
  Send,
  Share2,
  ShieldCheck,
  Sun,
  UserPlus,
  Zap,
} from "lucide-react";
import { Market, Match, SocialPost } from "@/lib/types";
import { SpartaLogo } from "./SpartaLogo";
import { SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";
import { computeOutcomeSignal } from "@/lib/outcome-model";

interface CommentItem {
  id: string;
  authorName: string;
  authorHandle: string;
  verified?: boolean;
  sideBadge?: { outcome: "yes" | "no"; price: number };
  body: string;
  likes: number;
  createdAtLabel: string;
}

function seedCommentsForPost(post: SocialPost): CommentItem[] {
  return [
    {
      id: `${post.id}_c1`,
      authorName: "Tactical Lens",
      authorHandle: "xg_oracle",
      verified: true,
      sideBadge: { outcome: "yes", price: 61 },
      body: "The press trap on the right half-space completely flipped the expected threat curve. Still value under 65¢.",
      likes: 18,
      createdAtLabel: "14m ago",
    },
    {
      id: `${post.id}_c2`,
      authorName: "Maya Lin",
      authorHandle: "courtside_maya",
      verified: true,
      sideBadge: { outcome: "no", price: 38 },
      body: "Fading the knee-jerk spike here — bench depth in the final 20 minutes usually drags this back toward 55¢.",
      likes: 9,
      createdAtLabel: "9m ago",
    },
    {
      id: `${post.id}_c3`,
      authorName: "Kieran Doyle",
      authorHandle: "matchday_kd",
      body: "Just backed this in 1 click with USDC. Way cleaner than fighting a clunky sportsbook slip.",
      likes: 5,
      createdAtLabel: "4m ago",
    },
  ];
}

export function PostDetailClient({
  post,
  linkedMarkets,
  matchMap,
}: {
  post: SocialPost;
  linkedMarkets: Market[];
  matchMap: Record<string, Match>;
}) {
  const [dark, setDark] = useState(false);
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [following, setFollowing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [payToken, setPayToken] = useState<"USDC" | "SOL">("USDC");
  const [toast, setToast] = useState<string | null>(null);

  const [comments, setComments] = useState<CommentItem[]>(() => seedCommentsForPost(post));
  const [likedCommentIds, setLikedCommentIds] = useState<Record<string, boolean>>({});
  const [replyText, setReplyText] = useState("");

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try {
      const saved = localStorage.getItem(`sparta_comments_${post.id}`);
      if (saved) {
        const extra = JSON.parse(saved) as CommentItem[];
        if (Array.isArray(extra) && extra.length > 0) {
          setComments([...extra, ...seedCommentsForPost(post)]);
        }
      }
    } catch {
      // ignore
    }
  }, [post.id]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("sparta_theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const newComment: CommentItem = {
      id: `reply_${Date.now()}`,
      authorName: "You",
      authorHandle: "alex_sports",
      verified: true,
      body: replyText.trim(),
      likes: 1,
      createdAtLabel: "Just now",
    };
    const next = [newComment, ...comments];
    setComments(next);
    setReplyText("");
    try {
      const userOnly = next.filter((c) => c.id.startsWith("reply_"));
      localStorage.setItem(`sparta_comments_${post.id}`, JSON.stringify(userOnly));
    } catch {
      // ignore
    }
    showNotice("Reply posted to thread");
  };

  const handleQuickBet = async (mk: Market, outcome: "yes" | "no") => {
    const idemKey = `sparta_post_${mk.id}_${outcome}_${Date.now()}`;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idemKey },
        body: JSON.stringify({
          idempotencyKey: idemKey,
          marketId: mk.id,
          side: "buy",
          outcome,
          type: "market",
          amountUsd: 25,
          maxSlippageBps: 100,
          mode: "simulation",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");
      showNotice(
        `Instant Fill · ${outcome.toUpperCase()} @ ${Math.round(data.averagePrice * 100)}¢ ($25 ${payToken})`
      );
    } catch {
      showNotice("Order simulated — ready on live feed");
    }
  };

  const handleTip = async () => {
    try {
      await fetch("/api/tips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toHandle: post.authorHandle,
          amount: payToken === "SOL" ? 0.03 : 5,
          token: payToken,
        }),
      });
    } catch {
      // ignore
    }
    showNotice(`Tipped @${post.authorHandle} ${payToken === "SOL" ? "0.03 SOL" : "$5 USDC"}`);
  };

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.href).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 bg-[var(--bg)]/85 shadow-[0_1px_0_var(--border)] backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-3xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="gloss-card inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Feed
            </Link>
            <span className="text-sm font-extrabold tracking-tight text-[var(--ink)]">
              Post Thread
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="hidden sm:block">
              <SpartaLogo size={28} />
            </Link>
            <button
              onClick={() => setPayToken(payToken === "USDC" ? "SOL" : "USDC")}
              className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
            >
              {payToken === "USDC" ? <UsdcIcon size={14} /> : <SolIcon size={14} />}
              {payToken}
            </button>
            <button
              onClick={toggleTheme}
              className="gloss-card flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-2)]"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 pb-20">
        {/* Main Post Card */}
        <article className="gloss-card squircle-lg p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-extrabold text-white">
                {post.authorName
                  .split(/\s+/)
                  .map((s) => s[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-base font-extrabold text-[var(--ink)]">
                  <Link
                    href={`/u/${encodeURIComponent(post.authorHandle)}`}
                    className="hover:text-[var(--accent)] hover:underline"
                  >
                    {post.authorName}
                  </Link>
                  {post.authorTier !== "Open" && (
                    <BadgeCheck className="h-4 w-4 text-[var(--accent)]" />
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>@{post.authorHandle}</span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => setFollowing(!following)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                      following
                        ? "bg-[var(--surface-2)] text-[var(--ink-2)]"
                        : "bg-[var(--accent-soft)] text-[var(--accent)]"
                    }`}
                  >
                    {!following && <UserPlus className="h-3 w-3" />}
                    {following ? "Following" : "Follow"}
                  </button>
                </div>
              </div>
            </div>

            {post.positionBadge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-3 py-1 text-xs font-bold text-[var(--yes)] tabular-nums">
                Backed {post.positionBadge.outcome.toUpperCase()} @{" "}
                {Math.round(post.positionBadge.entryPrice * 100)}¢
                <EyeOff className="h-3 w-3 opacity-75" />
              </span>
            )}
          </div>

          <p className="mt-4 text-lg leading-relaxed font-medium text-[var(--ink)]">{post.body}</p>

          {/* Attached Interactive Markets */}
          {linkedMarkets.length > 0 && (
            <div className="mt-5 space-y-3">
              {linkedMarkets.map((mk) => {
                const mt = mk.matchId ? matchMap[mk.matchId] : undefined;
                const yesPct = Math.round(mk.yesPrice * 100);
                const noPct = Math.round(mk.noPrice * 100);
                const sig = computeOutcomeSignal(mk);

                return (
                  <div key={mk.id} className="gloss-surface squircle-md p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--muted)]">{mk.league}</span>
                        {mt && (
                          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)] tabular-nums">
                            <ClubBadge code={mt.home.abbr} size={18} />
                            <span>
                              {mt.home.score !== null ? `${mt.home.score}–${mt.away.score}` : "vs"}
                            </span>
                            <ClubBadge code={mt.away.abbr} size={18} />
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/app/market/${encodeURIComponent(mk.id)}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
                      >
                        Full Market &amp; Book
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    </div>

                    <Link
                      href={`/app/market/${encodeURIComponent(mk.id)}`}
                      className="mt-2 block text-base font-extrabold text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {mk.question}
                    </Link>

                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleQuickBet(mk, "yes")}
                        className="gloss-pill-yes squircle-sm flex items-center justify-between px-4 py-2.5 text-sm font-bold tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" /> YES · $25
                        </span>
                        <span>{yesPct}¢</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickBet(mk, "no")}
                        className="gloss-pill-no squircle-sm flex items-center justify-between px-4 py-2.5 text-sm font-bold tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" /> NO · $25
                        </span>
                        <span>{noPct}¢</span>
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[var(--accent)]">
                        Bias Signal: {Math.round(sig.modelYesProb * 100)}% YES (+{sig.edgePct}%{" "}
                        {sig.recommendedSide.toUpperCase()})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <WorldIcon size={14} /> World.xyz ·{" "}
                        <ShieldCheck className="h-3.5 w-3.5 text-[var(--yes)]" />{" "}
                        {mk.resolutionSource.split("·")[0].trim()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Engagement Bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4 text-xs font-bold text-[var(--muted)]">
            <button
              type="button"
              onClick={() => setLiked(!liked)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-[var(--surface-2)] ${
                liked ? "text-[var(--no)]" : ""
              }`}
            >
              <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
              <span className="tabular-nums">{post.likes + (liked ? 1 : 0)}</span>
            </button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5">
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{comments.length} replies</span>
            </span>
            <button
              type="button"
              onClick={() => setReposted(!reposted)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-[var(--surface-2)] ${
                reposted ? "text-[var(--yes)]" : ""
              }`}
            >
              <Repeat2 className="h-4 w-4" />
              <span>{reposted ? "Reposted" : "Repost"}</span>
            </button>
            <button
              type="button"
              onClick={handleTip}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-[var(--gold)] transition hover:brightness-105"
            >
              <Coins className="h-4 w-4" />
              Tip {payToken}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-[var(--surface-2)] hover:text-[var(--ink)]"
            >
              <Share2 className="h-4 w-4" />
              {copied ? "Copied!" : "Share"}
            </button>
          </div>
        </article>

        {/* Reply Composer */}
        <form onSubmit={handleReplySubmit} className="gloss-card squircle-lg p-4">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-extrabold text-white">
              AR
            </div>
            <div className="flex-1">
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Reply to @${post.authorHandle}... share your read on this call`}
                className="w-full resize-none bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
              />
              <div className="mt-2 flex justify-end border-t border-[var(--border)] pt-2">
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  Reply
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Comments List */}
        <section className="space-y-3">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Replies ({comments.length})
          </h2>
          {comments.map((c) => {
            const cLiked = Boolean(likedCommentIds[c.id]);
            return (
              <div key={c.id} className="gloss-card squircle-md p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-extrabold text-[var(--ink)]">
                      {c.authorName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-sm font-bold text-[var(--ink)]">
                        <span>{c.authorName}</span>
                        {c.verified && <BadgeCheck className="h-3.5 w-3.5 text-[var(--accent)]" />}
                        <span className="font-medium text-[var(--muted)]">@{c.authorHandle}</span>
                        <span className="text-[var(--faint)]">· {c.createdAtLabel}</span>
                      </div>
                    </div>
                  </div>
                  {c.sideBadge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        c.sideBadge.outcome === "yes"
                          ? "bg-[var(--yes-soft)] text-[var(--yes)]"
                          : "bg-[var(--no-soft)] text-[var(--no)]"
                      }`}
                    >
                      {c.sideBadge.outcome.toUpperCase()} @ {c.sideBadge.price}¢
                    </span>
                  )}
                </div>
                <p className="mt-2.5 pl-[46px] text-sm leading-relaxed text-[var(--ink-2)]">
                  {c.body}
                </p>
                <div className="mt-2 pl-[46px]">
                  <button
                    type="button"
                    onClick={() =>
                      setLikedCommentIds((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                    }
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition ${
                      cLiked ? "text-[var(--no)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${cLiked ? "fill-current" : ""}`} />
                    <span className="tabular-nums">{c.likes + (cLiked ? 1 : 0)}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {toast && (
        <div className="animate-fill-pop fixed bottom-6 right-4 z-50">
          <div className="gloss-card squircle-md flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--yes)]" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
