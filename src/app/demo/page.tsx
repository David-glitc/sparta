import React from "react";
import { DemoPlayerClient } from "@/components/DemoPlayerClient";

export const metadata = {
  title: "Live Product Demo · SPARTA",
  description:
    "Watch the 2-minute SPARTA live walkthrough on Solana Devnet: 5-network sports wire, live order fills, Match Centre, creator markets, and 13-tool AI Agent MCP server.",
  openGraph: {
    title: "Live Product Demo · SPARTA",
    description:
      "Trade the game. Back your takes. Watch the 2-minute SPARTA product walkthrough with synchronized chapter transcript and on-chain Devnet proofs.",
    url: "https://sparta.kierkegaard.space/demo",
    type: "video.other",
  },
};

export default function DemoPage() {
  return <DemoPlayerClient />;
}
