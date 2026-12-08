import { type NextRequest } from "next/server";
import { copyService } from "@/server/copy";
import { handle, ok } from "@/server/copy/http";
import { type FollowStatus } from "@/server/copy/model";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const b = (await req.json()) as Record<string, unknown>;
    await copyService().setStatus({
      followId: decodeURIComponent((await params).id),
      followerHandle: String(b.followerHandle ?? ""),
      status: String(b.status ?? "") as FollowStatus,
    });

    return ok({ ok: true });
  });
}
