import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SPARTA — Trade the Game",
    short_name: "SPARTA",
    description: "Social sports prediction feed with 1-click USDC & SOL predictions and creator rewards.",
    start_url: "/app",
    display: "standalone",
    background_color: "#F5F7FB",
    theme_color: "#2563EB",
  };
}
