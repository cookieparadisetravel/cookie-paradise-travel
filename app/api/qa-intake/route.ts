import { env, waitUntil } from "cloudflare:workers";
import { z } from "zod";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { campaignAttribution, leadPhoneMessage } from "@/lib/trip-guide";
import { referralFromCookie } from "@/lib/salon-referrals";
import { deliverTripGuideLead, metaLeadDelivery } from "@/lib/meta-conversions";
import {
  isValidOptionalPhone,
  qaTextNumber,
  reminderDueAt,
  sessionForIntake,
  qaIntakeTrips,
  qaInterestOptions,
  qaPartySizes,
} from "@/lib/qa-intake";
import { qaTextingReady } from "@/lib/qa-quo";
import { saveQaIntake } from "@/lib/qa-intake-service";

export async function GET() {
  return Response.json({ smsReady: await qaTextingReady() }, { headers: { "Cache-Control": "no-store" } });
}

const schema = z.object({
  fullName: z.string().trim().min(1).max(121),
  email: z.string().trim().toLowerCase().email().max(180),
  phone: z.string().trim().max(40).default(""),
  trip: z.enum(qaIntakeTrips),
  interests: z.array(z.enum(qaInterestOptions)).max(6).default([]),
  timing: z.string().trim().min(1).max(40).default("not_sure"),
  partySize: z.enum(qaPartySizes),
  question: z.string().trim().max(1000).default(""),
  smsConsent: z.boolean().default(false),
  smsSessionDate: z.string().max(10).default(""),
  newsletterConsent: z.boolean().default(false),
  pagePath: z.string().trim().max(120).default("/"),
  sessionDate: z.string().trim().max(20).default(""),
  submissionId: z.string().uuid(),
  turnstileToken: z.string().min(1).max(2048),
  website: z.string().max(500).default(""),
  attribution: z.unknown().optional(),
}).strict();

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Please submit from this website." }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "JSON is required." }, { status: 415 });
  let raw: unknown;
  try { raw = JSON.parse(await boundedBody(request, 16_384)); }
  catch { return Response.json({ error: "Please review your request and try again." }, { status: 400 }); }
  if (raw && typeof raw === "object" && "website" in raw && raw.website) return Response.json({ ok: true, emailStatus: "not_sent" });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return Response.json({ error: "Please complete your name, email, trip and party size." }, { status: 400 });
  if (!isValidOptionalPhone(parsed.data.phone)) return Response.json({ error: leadPhoneMessage }, { status: 400 });
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || env.SQUARE_ENV !== "production") return Response.json({ error: "The request form is temporarily unavailable. Please try again later." }, { status: 503 });
  try {
    const body = new URLSearchParams({ secret, response: parsed.data.turnstileToken });
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) body.set("remoteip", ip);
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(10_000) });
    const verification = check.ok ? await check.json() as { success?: boolean; action?: string; hostname?: string } : null;
    if (!verification?.success || verification.action !== "qa_intake" || verification.hostname !== new URL(request.url).hostname) {
      return Response.json({ error: "Human verification expired. Please try again." }, { status: 400 });
    }
    // Require the new, session-specific choice. Cached versions of the old form cannot opt in.
    const { smsSessionDate, ...data } = parsed.data;
    const smsConsent = Boolean(data.smsConsent && smsSessionDate);
    if (smsConsent) {
      const session = sessionForIntake(data.trip, data.sessionDate || undefined);
      if (!session || smsSessionDate !== session.date || Date.now() >= +reminderDueAt(session) ||
          !qaTextNumber(data.phone) || !await qaTextingReady()) {
        return Response.json({ error: "Text reminders are unavailable. Uncheck the box to continue by email." }, { status: 400 });
      }
    }
    const result = await saveQaIntake({
      ...data, smsConsent, smsSessionDate,
      attribution: campaignAttribution(parsed.data.attribution),
      referralCode: referralFromCookie(request.headers.get("cookie"))?.code ?? null,
    });
    const delivery = metaLeadDelivery(env);
    if (delivery) {
      const job = deliverTripGuideLead(delivery, {
        eventId: parsed.data.submissionId, request, email: parsed.data.email, phone: parsed.data.phone, fullName: parsed.data.fullName,
      }).catch(() => { console.error("Meta website lead event was not recorded."); });
      let scheduled = false;
      try {
        if (typeof waitUntil === "function") { waitUntil(job); scheduled = true; }
      } catch { scheduled = false; }
      if (!scheduled) await job;
    }
    return Response.json({ ok: true, ...result }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("Q&A intake could not be completed.");
    return Response.json({ error: "We could not finish your request. Please try again." }, { status: 503 });
  }
}
