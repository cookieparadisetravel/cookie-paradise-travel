"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { metaPixelInstallSource, pagePath, resolveMetaPixelId, shouldTrackPage, viewContentForPath, type MetaEventData } from "@/lib/meta-pixel";

type FacebookPixel = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  disablePushState?: boolean;
  queue: unknown[];
  loaded: boolean;
  version: string;
  push: FacebookPixel;
};

declare global {
  interface Window {
    fbq?: FacebookPixel;
    _fbq?: FacebookPixel;
    __cookieParadiseMetaPixel?: "measuring" | "paused";
  }
}

function installMetaPixel(pixelId: string) {
  if (typeof document === "undefined" || window.fbq) return;
  const script = document.createElement("script");
  script.dataset.cookieParadiseMetaPixel = "true";
  script.text = metaPixelInstallSource(pixelId);
  document.head.appendChild(script);
}

function pauseMetaPixel() {
  // An already loaded pixel must not send a private address or keep reading the page.
  if (typeof window === "undefined") return;
  window.__cookieParadiseMetaPixel = "paused";
  const fbq = window.fbq;
  if (!fbq) return;
  fbq.disablePushState = true;
  fbq("consent", "revoke");
}

function resumeMetaPixel() {
  const fbq = window.fbq;
  if (!fbq) return;
  fbq.disablePushState = true;
  window.__cookieParadiseMetaPixel = "measuring";
  fbq("consent", "grant");
}

export function trackMetaLead(eventId: string, params: MetaEventData) {
  if (typeof window === "undefined" || window.__cookieParadiseMetaPixel !== "measuring" || !window.fbq) return;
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
      pauseMetaPixel();
      return;
    }
    installMetaPixel(id);
    resumeMetaPixel();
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
