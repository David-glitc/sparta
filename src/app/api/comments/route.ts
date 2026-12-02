import { NextResponse } from "next/server";
import { fetchCommentsFromD1, persistCommentToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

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
      likes: 1,
      createdAtLabel: "Live · D1",
    })),
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "comments", 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many replies — slow down slightly." }, { status: 429 });
  }

  try {
    const body = (await req.json()) as {
      postId?: string;
      authorName?: string;
      authorHandle?: string;
      body?: string;
    };
    const postId = String(body.postId || "").trim();
    const text = String(body.body || "").trim().slice(0, 500);
    if (!postId || !text) {
      return NextResponse.json({ error: "postId and body are required." }, { status: 400 });
    }
    const comment = {
      id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      postId,
      authorName: String(body.authorName || "Alex Rivera").slice(0, 40),
      authorHandle: String(body.authorHandle || "alex_sports").replace(/^@/, "").slice(0, 28),
      body: text,
      createdAt: new Date().toISOString(),
    };
    const savedToD1 = await persistCommentToD1(comment);
    return NextResponse.json({ ok: true, savedToD1, comment });
  } catch {
    return NextResponse.json({ error: "Invalid comment payload" }, { status: 400 });
  }
}
