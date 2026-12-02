import { NextRequest, NextResponse } from "next/server";
import { createSocialPost } from "@/lib/store";
import { persistPostToD1 } from "@/lib/d1";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.body || String(body.body).trim().length < 2) {
      return NextResponse.json({ error: "Post body required" }, { status: 400 });
    }
    const post = createSocialPost({
      authorHandle: String(body.authorHandle || "spartan"),
      authorName: String(body.authorName || body.authorHandle || "Spartan"),
      body: String(body.body),
      taggedMarketIds: Array.isArray(body.taggedMarketIds) ? body.taggedMarketIds : [],
    });
    void persistPostToD1({
      id: post.id,
      authorHandle: post.authorHandle,
      authorName: post.authorName,
      body: post.body,
      taggedMarketIds: post.taggedMarketIds,
      createdAt: post.createdAt,
    });

    return NextResponse.json(post, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to publish post";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
