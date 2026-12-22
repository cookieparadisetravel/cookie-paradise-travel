"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { pagePath, shouldTrackPage } from "@/lib/meta-pixel";

const GA4_MEASUREMENT_ID = "G-C35XQNJH60";

declare global {
  interface Window {
    dataLayer?: unknown[];
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

export function resolveGtmId(value: string | null | undefined) {
  const id = value?.trim() ?? "";
  return /^GTM-[A-Z0-9]{4,12}$/.test(id) ? id : null;
}

function installGtm(gtmId: string) {
  if (typeof document === "undefined" || document.querySelector("script[data-cookie-paradise-gtm]")) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.dataset.cookieParadiseGtm = "true";
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  document.head.appendChild(script);
}

/** Loads GTM only on public pages, with the same private-page rule as the Meta Pixel. */
export function GoogleTagManager({ gtmId }: { gtmId: string | null }) {
  const pathname = usePathname();
  const id = resolveGtmId(gtmId) ?? resolveGtmId(process.env.NEXT_PUBLIC_GTM_ID);
  useEffect(() => {
    if (!id) return;
    const trackable = shouldTrackPage(pagePath(pathname || "/"));
    // GA4's own opt-out flag stops page_view on private pages after a client-side navigation.
    window[`ga-disable-${GA4_MEASUREMENT_ID}`] = !trackable;
    if (!trackable && document.querySelector("script[data-cookie-paradise-gtm]")) {
      // A fresh private page has no GTM script, so it won't reload again.
      window.location.reload();
      return;
    }
    if (trackable) installGtm(id);
  }, [id, pathname]);
  return null;
}
