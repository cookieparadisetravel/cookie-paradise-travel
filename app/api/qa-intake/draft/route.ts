import { env } from "cloudflare:workers";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { qaDraftSchema, saveQaDraft } from "@/lib/qa-drafts";

function reply(status: number) {
  return Response.json({ ok: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply(403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply(415);
  let raw: unknown;
  try { raw = JSON.parse(await boundedBody(request, 16_384)); }
  catch { return reply(400); }
  const parsed = qaDraftSchema.safeParse(raw);
  if (!parsed.success) return reply(400);
  if (parsed.data.website) return reply(200);
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || env.SQUARE_ENV !== "production") return reply(503);
  try {
    const token = parsed.data.turnstileToken;
    if (token) {
      const body = new URLSearchParams({ secret, response: token });
      const ip = request.headers.get("CF-Connecting-IP");
      if (ip) body.set("remoteip", ip);
      const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST", body, signal: AbortSignal.timeout(10_000),
      });
      const verification = check.ok ? await check.json() as { success?: boolean; action?: string; hostname?: string } : null;
      if (!verification?.success || verification.action !== "qa_draft" || verification.hostname !== new URL(request.url).hostname) return reply(403);
    }
    return reply(await saveQaDraft(parsed.data, Boolean(token)) ? 200 : 409);
  } catch {
    return reply(503);
  }
}
