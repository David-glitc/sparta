import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import { QueryProvider } from "@/components/QueryProvider";
import "./globals.css";

const onest = Onest({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
        <link rel="manifest" href="/manifest" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" href="/favicon-32x32.png" sizes="32x32" type="image/png" />
        <link rel="icon" href="/favicon-16x16.png" sizes="16x16" type="image/png" />
        <meta name="theme-color" content="#2563EB" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#080A0F" media="(prefers-color-scheme: dark)" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="SPARTA" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('sparta_theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Service worker registration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){if('serviceWorker'in navigator){navigator.serviceWorker.register('/sw.js').then(function(r){console.log('SPARTA SW registered',r.scope)}).catch(function(e){console.log('SPARTA SW register failed',e)})}})();`,
          }}
        />
      </head>
      <body className="antialiased selection:bg-[var(--accent)]/20 selection:text-[var(--ink)]" data-viewport-fit="cover">
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
