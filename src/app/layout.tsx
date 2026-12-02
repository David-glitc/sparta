import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";

const onest = Onest({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-onest",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://sparta.kierkegaard.space";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F7FB" },
    { media: "(prefers-color-scheme: dark)", color: "#080A0F" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SPARTA — Trade the Game · Social Sports Prediction",
    template: "%s · SPARTA",
  },
  description:
    "The live sports social feed where every take has a market. 1-click predictions in USDC & SOL powered by World, turn hot takes into live markets, and earn 0.1% creator rewards.",
  keywords: [
    "SPARTA",
    "sports prediction",
    "social sports feed",
    "live scores",
    "Solana",
    "USDC",
    "SOL",
    "World sports markets",
    "creator rewards",
  ],
  authors: [{ name: "SPARTA" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "SPARTA",
    title: "SPARTA — Trade the Game.",
    description:
      "Drop a take, back it in 1 click with USDC or SOL, and earn 0.1% creator rewards on every trade.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SPARTA — Trade the Game.",
    description:
      "The X-like live sports feed where every hot take can become a live market. Instant 1-click fills in USDC & SOL.",
    creator: "@sparta_markets",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "SPARTA",
    applicationCategory: "SportsApplication",
    operatingSystem: "Web",
    description:
      "Social sports prediction feed with 1-click USDC and SOL predictions, live scores, and creator rewards.",
    url: SITE_URL,
  };

  return (
    <html lang="en" className={onest.variable} suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/markdown" href="/llms.txt" title="SPARTA Agent Engine Context (AEO)" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('sparta_theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased selection:bg-[var(--accent)]/20 selection:text-[var(--ink)]">
        {children}
      </body>
    </html>
  );
}
