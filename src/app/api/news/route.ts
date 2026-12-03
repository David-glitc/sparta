import { NextResponse } from "next/server";
import { fetchLiveSportsNews } from "@/lib/live-news";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await fetchLiveSportsNews();
  return NextResponse.json({
    ok: true,
    updatedAt: new Date().toISOString(),
    count: items.length,
    items,
  });
}
