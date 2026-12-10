"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import { useWallets as useSolanaWallets, useSignAndSendTransaction } from "@privy-io/react-auth/solana";
import { executeTip, TipError } from "@/lib/solana-tip-client";
import { solscanTxUrl } from "@/lib/solana-tip";
import { SOLANA_CHAIN, b58Encode } from "@/lib/solana-tx";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle as BadgeCheck,
  CheckCircle as CheckCircle2,
  DollarSign as Coins,
  EyeOff,
  Heart,
  MessageCircle,
  Radio,
  Repeat as Repeat2,
  Send,
  Share2,
  Shield as ShieldCheck,
  UserPlus,
  Zap,
} from "@/components/icons";
import { type Market, type Match, type SocialPost } from "@/lib/types";
import { SolIcon, UsdcIcon, WorldIcon } from "./BrandIcons";
import { ClubBadge } from "./ClubBadge";
import { currentHandle } from "@/lib/session";
import { playClickSound } from "@/lib/sound";
import { copyText } from "@/lib/clipboard";
import { asRecord } from "@/lib/json-guards";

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

export function PostDetailClient({
  post,
  linkedMarkets,
  matchMap,
}: {
  post: SocialPost;
  linkedMarkets: Market[];
  matchMap: Record<string, Match>;
}) {
  const { authenticated, user: privyUser, login } = usePrivy();
  const { wallets: solanaWallets } = useSolanaWallets();
  const solanaTx = useSignAndSendTransaction();
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [following, setFollowing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [payToken, setPayToken] = useState<"USDC" | "SOL">("USDC");
  const [toast, setToast] = useState<string | null>(null);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [likedCommentIds, setLikedCommentIds] = useState<Partial<Record<string, boolean>>>({});
  const [replyText, setReplyText] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);

  const isNewsWire = Boolean(post.newsCard);

  const activeAuthor = (() => {
    if (authenticated && privyUser) {
      const email = privyUser.email?.address || privyUser.google?.email;
      const twitterHandle = privyUser.twitter?.username;
      const solAcc =
        privyUser.linkedAccounts.find(
          (a) => a.type === "wallet" && "chainType" in a && a.chainType === "solana"
        ) || privyUser.linkedAccounts.find((a) => a.type === "wallet");
      const addr =
        (solAcc && "address" in solAcc ? solAcc.address : undefined) || privyUser.wallet?.address;
      const name =
        privyUser.google?.name ||
        privyUser.twitter?.name ||
        (email ? email.split("@")[0] : undefined) ||
        (addr ? `Player ${addr.slice(0, 4)}` : "Spartan");
      const handle = (
        twitterHandle ||
        (email ? email.split("@")[0] : undefined) ||
        (addr ? `sol_${addr.slice(0, 6).toLowerCase()}` : "spartan")
      )
        .replace(/[^a-zA-Z0-9_]/g, "")
        .slice(0, 18);
      return { name, handle: handle || "spartan" };
    }
    const h = currentHandle();
    return h ? { name: h, handle: h } : { name: "Spartan", handle: "spartan" };
  })();

  const activeInitials = activeAuthor.name
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    let cancelled = false;
    setLoadingComments(true);
    fetch(`/api/comments?postId=${encodeURIComponent(post.id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const comments = asRecord(data).comments;
        // Our own /api/comments response; the array check guards an error body.
        if (!cancelled && Array.isArray(comments)) {
          setComments(comments as CommentItem[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingComments(false);
      });
    return () => {
      cancelled = true;
    };
  }, [post.id]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => { setToast(null); }, 3000);
  };

  const handleReplySubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!replyText.trim() || submittingReply) return;
    if (!authenticated) {
      playClickSound();
      login();
      return;
    }
    const text = replyText.trim();
    const optimistic: CommentItem = {
      id: `reply_${Date.now()}`,
      authorName: activeAuthor.name,
      authorHandle: activeAuthor.handle,
      verified: true,
      body: text,
      likes: 0,
      createdAtLabel: "Just now",
    };
    setSubmittingReply(true);
    setComments((prev) => [optimistic, ...prev]);
    setReplyText("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          authorName: activeAuthor.name,
          authorHandle: activeAuthor.handle,
          body: text,
        }),
      });
      if (res.ok) {
        showNotice("Reply saved to D1 thread");
      } else {
        showNotice("Reply posted locally");
      }
    } catch {
      showNotice("Reply could not be saved — try again");
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleTip = async () => {
    if (!authenticated) {
      playClickSound();
      login();
      return;
    }
    const wallet = solanaWallets.at(0);
    if (!wallet) {
      showNotice("Wallet still loading. Try again in a second.");
      return;
    }
    const amount = payToken === "SOL" ? 0.03 : 5;
    try {
      const { txSignature } = await executeTip({
        fromWallet: wallet.address,
        toHandle: post.authorHandle,
        amount,
        token: payToken,
        postId: post.id,
        signAndSend: async (transaction) => {
          const { signature } = await solanaTx.signAndSendTransaction({
            transaction,
            wallet,
            chain: SOLANA_CHAIN,
            options: { skipSimulation: true, optimisticBroadcast: true },
          });
          return b58Encode(signature);
        },
      });
      showNotice(
        `Tipped @${post.authorHandle} ${payToken === "SOL" ? "0.03 SOL" : "$5 USDC"} · ${solscanTxUrl(txSignature)}`
      );
    } catch (err) {
      showNotice(err instanceof TipError ? err.message : "Tip didn't go through. Nothing was sent.");
    }
  };

  const handleCopyLink = () => {
    if (typeof window === "undefined") return;
    void copyText(window.location.href).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => { setCopied(false); }, 2000);
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 lg:pb-12">
      {/* Inline Sticky Thread Bar (Left Sidebar stays mounted via AppShell!) */}
      <div className="gloss-card squircle-md sticky top-16 z-30 flex items-center justify-between px-3.5 py-2.5 lg:top-5">
        <div className="flex items-center gap-3">
          <Link
            href="/app"
            prefetch
            className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Feed
          </Link>
          <span className="text-sm font-extrabold tracking-tight text-[var(--ink)]">
            {isNewsWire ? "Live Wire Thread" : "Post Thread"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => { setPayToken(payToken === "USDC" ? "SOL" : "USDC"); }}
          className="gloss-surface inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
        >
          {payToken === "USDC" ? <UsdcIcon size={14} /> : <SolIcon size={14} />}
          {payToken}
        </button>
      </div>

      <div className="space-y-5">
        {/* Main Post Card */}
        <article className="gloss-card squircle-lg p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {isNewsWire ? (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Radio className="h-5 w-5" />
                </div>
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-extrabold text-white">
                  {post.authorName
                    .split(/\s+/)
                    .map((s) => s[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}

              <div>
                {isNewsWire && post.newsCard ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                        {post.newsCard.sport}
                      </span>
                      <span className="text-sm font-extrabold text-[var(--ink)]">
                        {post.newsCard.source}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--muted)]">
                      {new Date(post.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </>
                ) : (
                  <>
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
                        onClick={() => { setFollowing(!following); }}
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
                  </>
                )}
              </div>
            </div>

            {isNewsWire && post.newsCard ? (
              <a
                href={post.newsCard.url}
                target="_blank"
                rel="noreferrer"
                title={`View original source on ${post.newsCard.source || post.authorName}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {post.newsCard.source || post.authorName}
                <ArrowUpRight className="h-3 w-3" />
              </a>
            ) : post.positionBadge ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--yes-soft)] px-3 py-1 text-xs font-bold text-[var(--yes-ink)] tabular-nums">
                Backed {post.positionBadge.outcome.toUpperCase()} @{" "}
                {Math.round(post.positionBadge.entryPrice * 100)}¢
                <EyeOff className="h-3 w-3 opacity-75" />
              </span>
            ) : null}
          </div>

          {isNewsWire && post.newsCard ? (
            <div className="mt-4 space-y-3">
              <h1 className="text-xl font-extrabold leading-snug tracking-tight text-[var(--ink)] sm:text-2xl">
                {post.newsCard.headline}
              </h1>
              {post.newsCard.description && (
                <p className="text-base leading-relaxed text-[var(--ink-2)]">
                  {post.newsCard.description}
                </p>
              )}
              {post.newsCard.imageUrl && (
                <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
                  <img
                    src={post.newsCard.imageUrl}
                    alt={post.newsCard.headline}
                    className="max-h-80 w-full object-cover"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="mt-4 whitespace-pre-line text-lg leading-relaxed font-medium text-[var(--ink)]">
              {post.body}
            </p>
          )}

          {/* Attached Interactive Markets — Clickable directly to /app/market/[id] */}
          {linkedMarkets.length > 0 && (
            <div className="mt-5 space-y-3">
              {linkedMarkets.map((mk) => {
                const mt = mk.matchId ? matchMap[mk.matchId] : undefined;
                const yesPct = Math.round(mk.yesPrice * 100);
                const noPct = Math.round(mk.noPrice * 100);

                return (
                  <div key={mk.id} className="gloss-surface squircle-md p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--muted)]">{mk.league}</span>
                        {mt && (
                          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--ink)] tabular-nums">
                            <ClubBadge code={mt.home.abbr} logo={mt.home.logo} size={18} />
                            <span>
                              {mt.home.score !== null ? `${mt.home.score}–${mt.away.score}` : "vs"}
                            </span>
                            <ClubBadge code={mt.away.abbr} logo={mt.away.logo} size={18} />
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
                      <Link
                        href={`/app/market/${encodeURIComponent(mk.id)}`}
                        className="gloss-pill-yes squircle-sm flex items-center justify-between px-4 py-2.5 text-sm font-bold tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" /> Trade YES
                        </span>
                        <span>{yesPct}¢</span>
                      </Link>
                      <Link
                        href={`/app/market/${encodeURIComponent(mk.id)}`}
                        className="gloss-pill-no squircle-sm flex items-center justify-between px-4 py-2.5 text-sm font-bold tabular-nums"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Zap className="h-3.5 w-3.5" /> Trade NO
                        </span>
                        <span>{noPct}¢</span>
                      </Link>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[11px] font-semibold text-[var(--muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <WorldIcon size={14} /> World.xyz ·{" "}
                        <ShieldCheck className="h-3.5 w-3.5 text-[var(--yes-ink)]" />{" "}
                        {(mk.resolutionSource.split("·")[0] ?? "").trim()}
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
              onClick={() => { setLiked(!liked); }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-[var(--surface-2)] ${
                liked ? "text-[var(--no-ink)]" : ""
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
              onClick={() => { setReposted(!reposted); }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-[var(--surface-2)] ${
                reposted ? "text-[var(--yes-ink)]" : ""
              }`}
            >
              <Repeat2 className="h-4 w-4" />
              <span>{reposted ? "Reposted" : "Repost"}</span>
            </button>
            {!isNewsWire && (
              <button
                type="button"
                onClick={handleTip}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-[var(--gold)] transition hover:brightness-105"
              >
                <Coins className="h-4 w-4" />
                Tip {payToken}
              </button>
            )}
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

        {/* Live D1 Reply Composer */}
        <form onSubmit={handleReplySubmit} className="gloss-card squircle-lg p-4">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-extrabold text-white">
              {activeInitials || "SP"}
            </div>
            <div className="flex-1">
              <textarea
                rows={2}
                value={replyText}
                onChange={(e) => { setReplyText(e.target.value); }}
                maxLength={500}
                placeholder={
                  isNewsWire
                    ? "Drop your take on this story... debate the odds with SPARTA traders"
                    : `Reply to @${post.authorHandle}... share your read on this call`
                }
                className="w-full resize-none bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
              />
              <div className="mt-2 flex items-center justify-between border-t border-[var(--border)] pt-2">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  {authenticated
                    ? `Replying as @${activeAuthor.handle}`
                    : "Sign in to post a live reply"}
                </span>
                <button
                  type="submit"
                  disabled={!replyText.trim() || submittingReply}
                  className="gloss-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                  {authenticated ? "Reply" : "Sign in to Reply"}
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Live D1 Comments List */}
        <section className="space-y-3">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
            Live Replies ({comments.length})
          </h2>

          {loadingComments ? (
            <div className="gloss-card squircle-md p-5">
              <div className="skeleton-shimmer h-4 w-48 rounded-full" />
              <div className="mt-2 skeleton-shimmer h-3 w-full rounded-full" />
            </div>
          ) : comments.length === 0 ? (
            <div className="gloss-card squircle-md p-8 text-center">
              <MessageCircle className="mx-auto h-6 w-6 text-[var(--muted)] opacity-70" />
              <p className="mt-2 text-xs font-bold text-[var(--ink)]">No replies yet</p>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                Be the first to debate this {isNewsWire ? "story" : "take"} on SPARTA.
              </p>
            </div>
          ) : (
            comments.map((c) => {
              const cLiked = Boolean(likedCommentIds[c.id]);
              return (
                <div key={c.id} className="gloss-card squircle-md p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-extrabold text-[var(--ink)]">
                        {c.authorName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1 text-sm font-bold text-[var(--ink)]">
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
                            ? "bg-[var(--yes-soft)] text-[var(--yes-ink)]"
                            : "bg-[var(--no-soft)] text-[var(--no-ink)]"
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
                      onClick={() => { setLikedCommentIds((prev) => ({ ...prev, [c.id]: !prev[c.id] })); }
                      }
                      className={`inline-flex items-center gap-1 text-xs font-semibold transition ${
                        cLiked ? "text-[var(--no-ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${cLiked ? "fill-current" : ""}`} />
                      <span className="tabular-nums">{c.likes + (cLiked ? 1 : 0)}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>

      {toast && (
        <div className="animate-fill-pop fixed bottom-6 right-4 z-50">
          <div className="gloss-card squircle-md flex items-center gap-2.5 px-4 py-3 text-xs font-bold text-[var(--ink)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--yes-ink)]" />
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
