import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { loadModule } from "../test-support/lead-fixture.ts";
import { boundedBody, sameOrigin } from "./lead-request.ts";
import { leadPhonePattern } from "./trip-guide.ts";
import { cruises, pandawRequestAction } from "../app/pandaw-river-cruises/cruises.ts";

test("Pandaw requests validate the cruise and visitor verification before emailing Trung", async context => {
  const hostname = "cookieparadisetravel.com";
  const origin = `https://${hostname}`;
  const captured: Record<string, unknown>[] = [];
  const providerMessages: Record<string, unknown>[] = [];
  const env = {
    TURNSTILE_SECRET_KEY: "test-only",
    OWNER_NOTIFICATION_EMAIL: "owner@example.test",
    MAILERSEND_API_TOKEN: "test-only",
    MAILERSEND_FROM_EMAIL: "sender@example.test",
  };
  const mail = await loadModule<typeof import("./mailersend-transactional.ts")>("lib/mailersend-transactional.ts", {
    "cloudflare:workers": { env },
    "./consultation": { consultationBookingUrl: "https://example.test/calendar" },
    "./travel-disclosures": { travelDisclosureEmailHtml: () => "", travelDisclosureText: () => "" },
  });
  const route = await loadModule<{ POST(request: Request): Promise<Response> }>("app/api/pandaw-requests/route.ts", {
    "cloudflare:workers": { env }, zod: { z },
    "@/lib/lead-request": { boundedBody, sameOrigin },
    "@/lib/mailersend-transactional": {
      sendPandawRequestEmail: async (input: Parameters<typeof mail.sendPandawRequestEmail>[0]) => {
        captured.push(input);
        return mail.sendPandawRequestEmail(input);
      },
    },
    "@/lib/trip-guide": { leadPhonePattern },
    "../../pandaw-river-cruises/cruises": { cruises, pandawRequestAction },
  });

  let validVerification = false, acceptEmail = true;
  context.mock.method(globalThis, "fetch", async (service: string, init: RequestInit) => {
    if (service === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      return Response.json({ success: true, hostname, action: validVerification ? pandawRequestAction : "trip_guide" });
    }
    assert.equal(service, "https://api.mailersend.com/v1/email");
    providerMessages.push(JSON.parse(String(init.body)));
    return new Response(null, { status: acceptEmail ? 202 : 503 });
  });
  const body = {
    name: "<Traveler>", email: "traveler@example.test", phone: "812-555-0100", cruise: "classic-mekong",
    travelWindow: "February 2028", travelers: "2", notes: "<Check cabin options>", website: "", token: "test-token",
  };
  const post = (overrides = {}, requestOrigin = origin) => route.POST(new Request(`${origin}/api/pandaw-requests`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: requestOrigin },
    body: JSON.stringify({ ...body, ...overrides }),
  }));

  assert.equal((await post({}, "https://other.example.test")).status, 403);
  assert.equal((await post({ cruise: "invented-cruise" })).status, 400);
  assert.equal((await post({ website: "spam" })).status, 200);
  assert.equal((await post()).status, 400);
  assert.equal(captured.length, 0);

  validVerification = true;
  assert.equal((await post()).status, 201);
  assert.equal(captured[0].cruise, "Classic Mekong");
  assert.equal(captured[0].travelers, 2);
  assert.deepEqual(providerMessages[0].to, [{ email: "owner@example.test", name: "Trung" }]);
  assert.match(String(providerMessages[0].html), /&lt;Check cabin options&gt;/);
  assert.equal((providerMessages[0].settings as { track_clicks: boolean }).track_clicks, false);

  acceptEmail = false;
  context.mock.method(console, "error", () => {});
  assert.equal((await post()).status, 503);
});
