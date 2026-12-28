import type { Metadata } from "next";
import { env } from "cloudflare:workers";
import "./globals.css";
import "./travel-brand.css";
import { WelcomeCreditPopup } from "./components/welcome-credit-popup";
import { SiteRegistration } from "./components/site-registration";
import { MetaPixel } from "./components/meta-pixel";
import { GoogleTagManager } from "./components/google-tag-manager";
import { resolveMetaPixelId } from "@/lib/meta-pixel";

function configuredMetaPixelId() {
  try {
    const runtime = resolveMetaPixelId((env as { NEXT_PUBLIC_META_PIXEL_ID?: string }).NEXT_PUBLIC_META_PIXEL_ID);
    if (runtime) return runtime;
  } catch {
    // Prerender has no Worker binding. The client can still use the build-time public variable.
  }
  return resolveMetaPixelId(process.env.NEXT_PUBLIC_META_PIXEL_ID);
}

function configuredGtmId() {
  // GoogleTagManager validates the ID and falls back to the build-time value in the browser.
  try {
    return (env as { NEXT_PUBLIC_GTM_ID?: string }).NEXT_PUBLIC_GTM_ID ?? null;
  } catch {
    return null;
  }
}

export const metadata: Metadata = {
  metadataBase: new URL("https://cookieparadisetravel.com"),
  title: "Vietnam Tours & Private Trips | Cookie Paradise Travel",
  description: "Small-group tours and private trips to Vietnam, planned with Trung Le in Columbus, Indiana. Explore local food, culture and everyday life at a pace that fits you.",
  openGraph: {
    type: "website",
    url: "https://cookieparadisetravel.com",
    siteName: "Cookie Paradise Travel Company",
    title: "Vietnam Tours & Private Trips | Cookie Paradise Travel",
    description: "Small-group tours and private trips to Vietnam, planned with Trung Le in Columbus, Indiana. Explore local food, culture and everyday life at a pace that fits you.",
    images: [{
      url: "/travel/social-preview-hue-v3.jpg",
      width: 1200,
      height: 630,
      alt: "Discover Southern Vietnam — the Imperial Citadel in Hue",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vietnam Tours & Private Trips | Cookie Paradise Travel",
    description: "Small-group tours and private trips to Vietnam, planned with Trung Le in Columbus, Indiana. Explore local food, culture and everyday life at a pace that fits you.",
    images: ["/travel/social-preview-hue-v3.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-US">
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=bite" />
        <link rel="apple-touch-icon" sizes="256x256" href="/travel-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* The App Router root layout is the document-wide location for this stylesheet. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..800;1,400..800&family=Valley+Sans:ital,wght@0,400..800;1,400..800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased"><MetaPixel pixelId={configuredMetaPixelId()} /><GoogleTagManager gtmId={configuredGtmId()} />{children}<SiteRegistration /><WelcomeCreditPopup /></body>
    </html>
  );
}
