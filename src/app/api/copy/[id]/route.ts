import { type NextRequest } from "next/server";
import { copyService } from "@/server/copy";
import { ErrInvalidStatus } from "@/server/copy/errors";
import { handle, ok } from "@/server/copy/http";
import { pickFields } from "@/lib/json-guards";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const b = pickFields(await req.json(), {
      followerHandle: "string",
      status: ["active", "paused", "stopped"],
    });
    // The copy routes map their sentinel errors to 4xx; a plain Error would be a 500.
    if (!b.status) throw ErrInvalidStatus;
    await copyService().setStatus({
      followId: decodeURIComponent((await params).id),
      followerHandle: b.followerHandle ?? "",
      status: b.status,
    });

    return ok({ ok: true });
  });
}
