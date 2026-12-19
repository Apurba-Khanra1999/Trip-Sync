import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const SITE_URL = "https://tripsyncpro.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "TripSync — Collaborative Trip Planning & Smart Expense Splitting",
    template: "%s | TripSync",
  },
  description:
    "Plan group trips effortlessly with TripSync. Build day-wise itineraries, vote in group polls, chat in real time, split bills 4 ways, track budgets, manage packing tasks, and settle balances — all in one installable mobile-first app.",
  keywords: [
    "TripSync",
    "trip planner",
    "collaborative travel planner",
    "group expense splitter",
    "Splitwise alternative",
    "Wanderlog alternative",
    "itinerary builder",
    "travel budget tracker",
    "debt simplification",
    "group trip polls",
    "travel packing checklist",
    "PWA travel app",
  ],
  authors: [{ name: "TripSync", url: SITE_URL }],
  creator: "TripSync",
  publisher: "TripSync",
  category: "travel",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "TripSync",
    title: "TripSync — Plan Together. Travel Together. Split Smarter.",
    description:
      "The all-in-one workspace for group trips: day-wise itineraries, 4-way bill splitting, smart debt settlement, group polls, real-time chat, emergency vault, and packing tasks.",
  },
  twitter: {
    card: "summary_large_image",
    title: "TripSync — Plan Together. Travel Together. Split Smarter.",
    description:
      "Build itineraries, run group polls, chat in real time, and split trip expenses with exact accounting. Free & mobile-first.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TripSync",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
