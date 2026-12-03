import type { MetadataRoute } from "next";

const ICON = (size: number, purpose?: "any" | "maskable") =>
  ({
    src: `/icons/icon-${size}x${size}${purpose === "maskable" ? "-maskable" : ""}.png`,
    sizes: `${size}x${size}`,
    type: "image/png",
    ...(purpose ? { purpose } : {}),
  }) as const;

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SPARTA — Trade the Game",
    short_name: "SPARTA",
    description:
      "Social sports prediction feed with 1-click USDC & SOL predictions and creator rewards.",
    start_url: "/app",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F5F7FB",
    theme_color: "#2563EB",
    categories: ["sports", "finance", "social"],
    id: "/app",
    screenshots: [
      {
        src: "/icons/screenshot-mobile.png",
        sizes: "390x844",
        type: "image/png",
        label: "SPARTA mobile feed",
        form_factor: "narrow",
      },
    ],
    icons: [
      ICON(16),
      ICON(32),
      ICON(72),
      ICON(96),
      ICON(128),
      ICON(144),
      ICON(152),
      ICON(192),
      ICON(384),
      ICON(512),
      ICON(512, "maskable"),
    ],
    shortcuts: [
      {
        name: "Create Market",
        short_name: "Create",
        description: "Start a new prediction market in one tap",
        url: "/app?tab=create",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Live Matches",
        short_name: "Live",
        description: "View live sports and active markets",
        url: "/app?tab=matches",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Portfolio",
        short_name: "Portfolio",
        description: "Your positions and PnL",
        url: "/app?tab=portfolio",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    display_override: ["window-controls-overlay", "standalone"],
    related_applications: [],
    prefer_related_applications: false,
  };
}
