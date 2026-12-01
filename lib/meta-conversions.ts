import { leadCustomData, metaLeadEventId, pagePath, resolveMetaPixelId, shouldTrackPage } from "./meta-pixel.ts";

const DEFAULT_GRAPH_VERSION = "v23.0";

export type MetaLeadConfig = {
  pixelId: string;
  accessToken: string;
  version: string;
  testEventCode?: string;
};

export function metaLeadDelivery(source: {
  NEXT_PUBLIC_META_PIXEL_ID?: string;
  META_CAPI_ACCESS_TOKEN?: string;
  META_GRAPH_API_VERSION?: string;
  META_TEST_EVENT_CODE?: string;
}): MetaLeadConfig | null {
  const pixelId = resolveMetaPixelId(source.NEXT_PUBLIC_META_PIXEL_ID);
  const accessToken = source.META_CAPI_ACCESS_TOKEN?.trim() ?? "";
  if (!pixelId || !accessToken) return null;
  const requested = source.META_GRAPH_API_VERSION ?? "";
  const version = /^v\d+\.\d+$/.test(requested) ? requested : DEFAULT_GRAPH_VERSION;
  const testCode = source.META_TEST_EVENT_CODE?.trim() ?? "";
  const testEventCode = /^TEST[0-9]{1,12}$/.test(testCode) ? testCode : undefined;
  return { pixelId, accessToken, version, testEventCode };
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function namePart(value: string) {
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]/g, "");
}

export function metaNameParts(fullName: string) {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return { fn: namePart(words[0] ?? ""), ln: words.length > 1 ? namePart(words[words.length - 1] ?? "") : "" };
}

export function metaPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `1${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return "";
}

export function cookieValue(header: string | null, name: string) {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1 || part.slice(0, separator).trim() !== name) continue;
    try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return undefined; }
  }
  return undefined;
}

function clickCookie(value: string | null | undefined, kind: "fbp" | "fbc") {
  if (!value || value.length > 200) return "";
  const pattern = kind === "fbp" ? /^fb\.\d+\.\d+\.\d+$/ : /^fb\.\d+\.\d+\.[\w-]+$/;
  return pattern.test(value) ? value : "";
}

function clientIp(value: string | null) {
  const ip = value?.trim() ?? "";
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) return ip;
  if (/^[0-9a-f:.]{2,64}$/i.test(ip) && ip.includes(":")) return ip;
  return "";
}

export function metaEventSourceUrl(request: Request) {
  const fallback = new URL(request.url).origin;
  const referer = request.headers.get("referer");
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    if (url.origin !== fallback || !shouldTrackPage(url.pathname)) return fallback;
    url.hash = "";
    const value = url.toString();
    return value.length <= 1000 ? value : `${url.origin}${pagePath(url.pathname)}`;
  } catch {
    return fallback;
  }
}

export async function metaLeadUserData(input: {
  email: string;
  phone: string;
  fullName: string;
  ip?: string | null;
  userAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}) {
  const userData: Record<string, string | string[]> = {};
  const email = input.email.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) userData.em = [await sha256(email)];
  const phone = metaPhone(input.phone);
  if (phone) userData.ph = [await sha256(phone)];
  const { fn, ln } = metaNameParts(input.fullName);
  if (fn) userData.fn = [await sha256(fn)];
  if (ln) userData.ln = [await sha256(ln)];
  const ip = clientIp(input.ip ?? null);
  const userAgent = input.userAgent?.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 512) ?? "";
  const fbp = clickCookie(input.fbp, "fbp");
  const fbc = clickCookie(input.fbc, "fbc");
  if (ip) userData.client_ip_address = ip;
  if (userAgent) userData.client_user_agent = userAgent;
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  return userData;
}

export async function deliverTripGuideLead(config: MetaLeadConfig, input: {
  eventId: string;
  request: Request;
  email: string;
  phone: string;
  fullName: string;
  campaign?: string | null;
}) {
  const eventId = metaLeadEventId(input.eventId);
  if (!eventId) return;
  const event = {
    event_name: "Lead",
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: "website",
    event_source_url: metaEventSourceUrl(input.request),
    user_data: await metaLeadUserData({
      email: input.email,
      phone: input.phone,
      fullName: input.fullName,
      ip: input.request.headers.get("cf-connecting-ip"),
      userAgent: input.request.headers.get("user-agent"),
      fbp: cookieValue(input.request.headers.get("cookie"), "_fbp"),
      fbc: cookieValue(input.request.headers.get("cookie"), "_fbc"),
    }),
    custom_data: leadCustomData(input.campaign),
  };
  const params = new URLSearchParams({ access_token: config.accessToken, data: JSON.stringify([event]) });
  if (config.testEventCode) params.set("test_event_code", config.testEventCode);
  const response = await fetch(`https://graph.facebook.com/${config.version}/${config.pixelId}/events`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Meta lead event was rejected (${response.status}).`);
  }
  const result = await response.json().catch(() => null) as { events_received?: number } | null;
  if (!result || result.events_received !== 1) throw new Error("Meta lead event was not accepted.");
}
