import { type NextRequest } from "next/server";
import { copyService } from "@/server/copy";
import { handle, ok } from "@/server/copy/http";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ handle: string }> }) {
  return handle(async () => ok(await copyService().leader(decodeURIComponent((await params).handle))));
}
