import { type NextRequest, NextResponse } from "next/server";
import { fetchLiveSportsNews } from "@/lib/live-news";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const items = await fetchLiveSportsNews({ forceRefresh });
  const sources = Array.from(new Set(items.map((item) => item.source)));

  return NextResponse.json(
    {
      ok: true,
      updatedAt: new Date().toISOString(),
      count: items.length,
      sources,
      items,
    },
    {
      headers: {
        "Cache-Control": forceRefresh
          ? "no-store"
          : "public, s-maxage=15, stale-while-revalidate=60",
      },
    }
  );
}
