"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pagePath, resolveMetaPixelId, shouldTrackPage, viewContentForPath, type MetaEventData } from "@/lib/meta-pixel";

type FacebookPixel = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  loaded: boolean;
  version: string;
  push: FacebookPixel;
};

declare global {
  interface Window {
    fbq?: FacebookPixel;
    _fbq?: FacebookPixel;
  }
}

// PageView is intentionally not inside this loader. The route effect below is the only caller,
// so the first load and later client navigations each record one view.
const PIXEL_LOADER = "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');";

function installMetaPixel(pixelId: string) {
  if (typeof document === "undefined" || window.fbq) return;
  const script = document.createElement("script");
  script.dataset.cookieParadiseMetaPixel = "true";
  script.text = `${PIXEL_LOADER}fbq('init',${JSON.stringify(pixelId)});`;
  document.head.appendChild(script);
}

export function trackMetaLead(eventId: string, params: MetaEventData) {
  if (typeof window === "undefined" || !window.fbq) return;
  window.fbq("track", "Lead", params, { eventID: eventId });
}

export function MetaPixel({ pixelId }: { pixelId: string | null }) {
  const pathname = usePathname();
  const id = resolveMetaPixelId(pixelId) ?? resolveMetaPixelId(process.env.NEXT_PUBLIC_META_PIXEL_ID);
  const lastView = useRef<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const path = pagePath(pathname || "/");
    if (!shouldTrackPage(path)) {
      lastView.current = null;
      return;
    }
    installMetaPixel(id);
    const timer = window.setTimeout(() => {
      if (lastView.current === path) return;
      lastView.current = path;
      window.fbq?.("track", "PageView");
      const content = viewContentForPath(path);
      if (content) window.fbq?.("track", "ViewContent", content);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id, pathname]);
  return null;
}
