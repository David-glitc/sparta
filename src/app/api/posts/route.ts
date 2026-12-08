import { type NextRequest, NextResponse } from "next/server";
import { createSocialPost } from "@/lib/store";
import { incrementPostReactionD1, persistPostToD1 } from "@/lib/d1";
import { checkRateLimit } from "@/lib/rate-limit";
import { asRecord, optionalString, pickFields, stringArray } from "@/lib/json-guards";

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "posts", 20, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Too many posts — slow down slightly." }, { status: 429 });
  }
  try {
    const body = asRecord(await req.json());
    const text = optionalString(body.body)?.trim() ?? "";
    if (text.length < 2) {
      return NextResponse.json({ error: "Post body required" }, { status: 400 });
    }
    const authorHandle = optionalString(body.authorHandle) || "spartan";
    const post = createSocialPost({
      authorHandle,
      authorName: optionalString(body.authorName) || authorHandle,
      body: text,
      taggedMarketIds: stringArray(body.taggedMarketIds),
    });
    await persistPostToD1({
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

export async function PATCH(req: NextRequest) {
  const rl = checkRateLimit(req, "post-react", 60, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  try {
    const body = pickFields(await req.json(), {
      postId: "string",
      action: ["like", "unlike", "repost", "unrepost"],
    });
    if (!body.postId || !body.action) {
      return NextResponse.json({ error: "postId and action required" }, { status: 400 });
    }
    const field = body.action.includes("like") ? "likes" : "reposts";
    const delta = body.action.startsWith("un") ? -1 : 1;
    const savedToD1 = await incrementPostReactionD1(body.postId, field, delta);
    return NextResponse.json({ ok: true, savedToD1 });
  } catch {
    return NextResponse.json({ error: "Invalid reaction payload" }, { status: 400 });
  }
}
