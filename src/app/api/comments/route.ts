import { NextResponse } from "next/server";
import { fetchCommentsFromD1, persistCommentToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { pickFields } from "@/lib/json-guards";

export const dynamic = "force-dynamic";

function formatAge(iso: string): string {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "Just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86_400) return `${Math.floor(secs / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const postId = searchParams.get("postId") || "";
  if (!postId) {
    return NextResponse.json({ comments: [] });
  }
  const rows = await fetchCommentsFromD1(postId);
  return NextResponse.json({
    comments: rows.map((r) => ({
      id: r.id,
      authorName: r.author_name,
      authorHandle: r.author_handle,
      verified: true,
      body: r.body,
      likes: 0,
      createdAtLabel: formatAge(r.created_at),
    })),
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "comments", 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many replies — slow down slightly." }, { status: 429 });
  }

  try {
    const body = pickFields(await req.json(), {
      postId: "string",
      authorName: "string",
      authorHandle: "string",
      body: "string",
    });
    const postId = (body.postId ?? "").trim();
    const text = (body.body ?? "").trim().slice(0, 500);
    if (!postId || !text) {
      return NextResponse.json({ error: "postId and body are required." }, { status: 400 });
    }
    const comment = {
      id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      postId,
      authorName: (body.authorName || "Spartan").slice(0, 40),
      authorHandle: (body.authorHandle || "spartan").replace(/^@/, "").slice(0, 28),
      body: text,
      createdAt: new Date().toISOString(),
    };
    const savedToD1 = await persistCommentToD1(comment);
    return NextResponse.json({ ok: true, savedToD1, comment });
  } catch {
    return NextResponse.json({ error: "Invalid comment payload" }, { status: 400 });
  }
}
