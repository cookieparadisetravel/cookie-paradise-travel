export type MetaEventData = Record<string, string | number | string[]>;

const TOUR_VALUE = 3000;
const tours = {
  "/winter-vietnam": {
    content_name: "Winter Vietnam",
    content_category: "Vietnam tour",
    content_ids: ["winter_escape"],
    content_type: "product",
    campaign: "winter_escape",
    value: TOUR_VALUE,
    currency: "USD",
  },
  "/give-vietnam": {
    content_name: "Give Them Vietnam",
    content_category: "Vietnam tour",
    content_ids: ["gift_for_parents"],
    content_type: "product",
    campaign: "gift_for_parents",
    value: TOUR_VALUE,
    currency: "USD",
  },
} as const;

const privatePrefixes = [
  "/admin",
  "/api",
  "/visa-information",
  "/start-booking",
  "/payment-preference",
  "/autopay-authorization",
  "/traveler-agreement",
  "/traveler-list",
  "/trip-guide/stop",
];

const eventIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function pagePath(pathname: string) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/** Public marketing pages only. Private tokens and the owner dashboard are not ad traffic. */
export function shouldTrackPage(pathname: string) {
  const path = pagePath(pathname);
  return !privatePrefixes.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

export function resolveMetaPixelId(value: string | null | undefined) {
  const pixelId = value?.trim() ?? "";
  return /^[0-9]{10,20}$/.test(pixelId) ? pixelId : null;
}

const PIXEL_STUB = "!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];n.disablePushState=!0;t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');";

/** Loader source. Automatic history tracking and form matching stay off, and PageView is not included. */
export function metaPixelInstallSource(pixelId: string) {
  const id = JSON.stringify(pixelId);
  return `${PIXEL_STUB}fbq('set','autoConfig',false,${id});fbq('init',${id});`;
}

export function viewContentForPath(pathname: string): MetaEventData | null {
  const tour = tours[pagePath(pathname) as keyof typeof tours];
  if (!tour) return null;
  return { ...tour, content_ids: [...tour.content_ids] };
}

export function leadCustomData(campaign?: string | null): MetaEventData {
  if (campaign === "winter_escape" || campaign === "gift_for_parents") {
    const content = campaign === "winter_escape" ? tours["/winter-vietnam"] : tours["/give-vietnam"];
    return {
      content_name: content.content_name,
      content_category: "trip_guide",
      content_ids: [campaign],
      campaign,
      value: TOUR_VALUE,
      currency: "USD",
    };
  }
  return { content_name: "Vietnam trip guide", content_category: "trip_guide" };
}

/** A saved guide request is HTTP 201. The honeypot's quiet success is 200 and must not count. */
export function isMeasuredLeadStatus(status: number) {
  return status === 201;
}

/** Browser and Conversions API must share this id. It is the form UUID, not the stored website: id. */
export function metaLeadEventId(value: string | null | undefined) {
  const id = value?.trim() ?? "";
  return eventIdPattern.test(id) ? id.toLowerCase() : null;
}
