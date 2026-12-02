import { SpartaApp } from "@/components/SpartaApp";

export default async function AppRoutePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const validTabs = ["feed", "matches", "create", "portfolio", "rewards", "settings", "brand"] as const;
  const initialTab = validTabs.includes(params.tab as (typeof validTabs)[number])
    ? (params.tab as (typeof validTabs)[number])
    : "feed";

  return <SpartaApp initialTab={initialTab} />;
}
