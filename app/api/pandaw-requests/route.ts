import { env } from "cloudflare:workers";
import { z } from "zod";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { sendPandawRequestEmail } from "@/lib/mailersend-transactional";
import { leadPhonePattern } from "@/lib/trip-guide";
import { cruises, pandawRequestAction } from "../../pandaw-river-cruises/cruises";

const requestSchema = z.object({
  cruise: z.string().max(60),
  name: z.string().trim().min(1).max(121),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).regex(new RegExp(`^(?:${leadPhonePattern})$`)),
  travelWindow: z.string().trim().min(1).max(120),
  travelers: z.coerce.number().int().min(1).max(99),
  notes: z.string().trim().max(1000),
  token: z.string().min(1).max(2048),
  website: z.string().max(500),
}).strict();

function reply(body: { ok: true } | { error: string }, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Please submit from this website." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Please submit from the booking form." }, 415);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await boundedBody(request, 8192));
  } catch {
    return reply({ error: "Please review the form and try again." }, 400);
  }

  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return reply({ error: "Please check your contact information and trip details." }, 400);
  const { cruise, name, email, phone, travelWindow, travelers, notes, token, website } = parsed.data;
  if (website) return reply({ ok: true }, 200);
  const selected = cruises.find(item => item.id === cruise);
  if (cruise && !selected) return reply({ error: "Please choose a cruise from the list." }, 400);

  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  const toEmail = env.OWNER_NOTIFICATION_EMAIL?.trim() || env.ADMIN_OWNER_EMAIL?.trim();
  if (!secret || !toEmail) return reply({ error: "The form is temporarily unavailable. Please schedule a call with Trung." }, 503);

  try {
    const body = new URLSearchParams({ secret, response: token });
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) body.set("remoteip", ip);

    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", body, signal: AbortSignal.timeout(10000),
    });
    if (!check.ok) return reply({ error: "Verification is temporarily unavailable. Please try again." }, 503);
    const verification = await check.json() as { success?: boolean; action?: string; hostname?: string };
    if (!verification.success || verification.action !== pandawRequestAction || verification.hostname !== new URL(request.url).hostname) {
      return reply({ error: "Verification expired. Please try again." }, 400);
    }
    await sendPandawRequestEmail({ toEmail, cruise: selected?.title ?? "Still deciding", name, email, phone, travelWindow, travelers, notes });
    return reply({ ok: true }, 201);
  } catch {
    console.error("Pandaw booking request delivery could not be confirmed.");
    return reply({ error: "We couldn’t confirm delivery. Please schedule a call with Trung or try again." }, 503);
  }
}
