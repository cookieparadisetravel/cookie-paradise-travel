import assert from "node:assert/strict";
import test from "node:test";
import { guideRequestSchema } from "./lead-request.ts";
import { deliverTripGuideLead, metaEventSourceUrl, metaLeadDelivery, metaLeadUserData, metaNameParts, metaPhone } from "./meta-conversions.ts";
import { isMeasuredLeadStatus, leadCustomData, metaLeadEventId, metaPixelInstallSource, resolveMetaPixelId, shouldTrackPage, viewContentForPath } from "./meta-pixel.ts";

const pixelId = "1189563496258304";

test("the pixel loader disables automatic history and form collection before init", () => {
  const source = metaPixelInstallSource(pixelId);
  assert.ok(source.indexOf("disablePushState=!0") < source.indexOf("fbevents.js"));
  assert.ok(source.indexOf("fbq('set','autoConfig',false,") < source.indexOf("fbq('init',"));
  assert.equal(source.includes("PageView"), false);
  assert.equal(source.includes(pixelId), true);
  assert.equal(source.includes("fbq('track'"), false);
});

test("pixel tracking is off unless the public id is a numeric pixel", () => {
  assert.equal(resolveMetaPixelId(undefined), null);
  assert.equal(resolveMetaPixelId("  "), null);
  assert.equal(resolveMetaPixelId("not-a-pixel"), null);
  assert.equal(resolveMetaPixelId(`${pixelId}abc`), null);
  assert.equal(resolveMetaPixelId(` ${pixelId} `), pixelId);
});

test("page views skip private flows and the two tour pages carry the December price", () => {
  for (const path of ["/", "/vietnam", "/winter-vietnam", "/give-vietnam/", "/privacy", "/private-vietnam-tours"]) assert.equal(shouldTrackPage(path), true);
  for (const path of ["/admin", "/admin/inquiries", "/api/trip-guide", "/visa-information/preview", "/start-booking/token", "/payment-preference/token", "/autopay-authorization/token", "/traveler-agreement/token", "/traveler-list/token", "/trip-guide/stop/token"]) {
    assert.equal(shouldTrackPage(path), false);
  }
  const winter = viewContentForPath("/winter-vietnam");
  const gift = viewContentForPath("/give-vietnam/");
  assert.equal(winter?.campaign, "winter_escape");
  assert.equal(winter?.content_name, "Winter Vietnam");
  assert.equal(winter?.value, 3000);
  assert.equal(winter?.currency, "USD");
  assert.deepEqual(gift?.content_ids, ["gift_for_parents"]);
  assert.equal(gift?.value, 3000);
  assert.equal(viewContentForPath("/vietnam"), null);
  assert.equal(viewContentForPath("/winter-vietnam/extra"), null);
});

test("only a saved guide request counts as a Lead and the event id is the raw submission UUID", () => {
  assert.equal(isMeasuredLeadStatus(201), true);
  for (const status of [200, 202, 204, 400, 503]) assert.equal(isMeasuredLeadStatus(status), false);
  const id = "AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE";
  assert.equal(metaLeadEventId(id), id.toLowerCase());
  assert.equal(metaLeadEventId(`website:${id}`), null);
  assert.equal(metaLeadEventId(""), null);
  assert.equal(leadCustomData("winter_escape").value, 3000);
  assert.equal(leadCustomData("winter_escape").currency, "USD");
  assert.equal(leadCustomData("gift_for_parents").campaign, "gift_for_parents");
  assert.equal(leadCustomData(undefined).content_name, "Vietnam trip guide");
  assert.equal("value" in leadCustomData(null), false);
});

test("guide requests may name a December campaign without requiring older forms to send it", () => {
  const base = { fullName: "Example Traveler", email: "traveler@example.test", phone: "(812) 555-0123", timing: "december_2027", contactConsent: true, marketingConsent: false, submissionId: crypto.randomUUID(), turnstileToken: "test-only", offer: "retiree_december_2027" };
  assert.equal(guideRequestSchema.parse({ ...base, campaign: "gift_for_parents" }).campaign, "gift_for_parents");
  assert.equal(guideRequestSchema.parse(base).campaign, undefined);
  assert.equal(guideRequestSchema.safeParse({ ...base, campaign: "other" }).success, false);
});

test("server lead delivery is skipped until both the pixel id and access token are set", () => {
  assert.equal(metaLeadDelivery({}), null);
  assert.equal(metaLeadDelivery({ NEXT_PUBLIC_META_PIXEL_ID: pixelId }), null);
  assert.equal(metaLeadDelivery({ META_CAPI_ACCESS_TOKEN: "secret" }), null);
  assert.equal(metaLeadDelivery({ NEXT_PUBLIC_META_PIXEL_ID: "nope", META_CAPI_ACCESS_TOKEN: "secret" }), null);
  const ready = metaLeadDelivery({ NEXT_PUBLIC_META_PIXEL_ID: pixelId, META_CAPI_ACCESS_TOKEN: " secret ", META_GRAPH_API_VERSION: "v22.0", META_TEST_EVENT_CODE: "TEST12345" });
  assert.deepEqual(ready, { pixelId, accessToken: "secret", version: "v22.0", testEventCode: "TEST12345" });
  assert.equal(metaLeadDelivery({ NEXT_PUBLIC_META_PIXEL_ID: pixelId, META_CAPI_ACCESS_TOKEN: "secret", META_GRAPH_API_VERSION: "latest", META_TEST_EVENT_CODE: "not-a-code" })?.version, "v23.0");
  assert.equal(metaLeadDelivery({ NEXT_PUBLIC_META_PIXEL_ID: pixelId, META_CAPI_ACCESS_TOKEN: "secret", META_TEST_EVENT_CODE: "not-a-code" })?.testEventCode, undefined);
});

test("lead user data is normalized and hashed before it can leave the server", async () => {
  assert.deepEqual(metaNameParts(" Álex  Morgan Lee "), { fn: "alex", ln: "lee" });
  assert.equal(metaPhone("(812) 555-0100"), "18125550100");
  assert.equal(metaPhone("123"), "");
  const data = await metaLeadUserData({ email: " Traveler@Example.test ", phone: "(812) 555-0100", fullName: "Alex Morgan", ip: "203.0.113.8", userAgent: "TestBrowser", fbp: "fb.1.1700000000.1234567890", fbc: "not a cookie" });
  assert.deepEqual(data.em, ["0d927cccaccbb394b26e0f6f3a7ac65b00c9061edae7577993bc8e04ef5d18ea"]);
  assert.deepEqual(data.ph, ["3a3f2e60118e7dd3dec35492866885ee2fce02c491ca298fc479fc6a7f3d75ab"]);
  assert.deepEqual(data.fn, ["4135aa9dc1b842a653dea846903ddb95bfb8c5a10c504a7fa16e10bc31d1fdf0"]);
  assert.deepEqual(data.ln, ["d2a1ba788399c8d1c1273791c5d9937a0b844247425556a9464677ac6dbbbd1f"]);
  assert.equal(data.fbp, "fb.1.1700000000.1234567890");
  assert.equal(data.fbc, undefined);
  assert.equal(JSON.stringify(data).includes("traveler@example.test"), false);
  assert.equal(JSON.stringify(data).includes("812"), false);
});

test("a server Lead uses the same event id and does not put the token in the URL", async () => {
  const eventId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const request = new Request("https://example.test/api/trip-guide", { headers: {
    referer: "https://example.test/give-vietnam?utm_source=facebook&fbclid=click123",
    cookie: "_fbp=fb.1.1700000000.123; _fbc=fb.1.1700000000.IwAR_test",
    "cf-connecting-ip": "203.0.113.9",
    "user-agent": "LeadTest",
  } });
  assert.equal(metaEventSourceUrl(request), "https://example.test/give-vietnam?utm_source=facebook&fbclid=click123");
  assert.equal(metaEventSourceUrl(new Request("https://example.test/api/trip-guide", { headers: { referer: "https://example.test/admin/inquiries" } })), "https://example.test");
  const original = globalThis.fetch;
  try {
    let target = "";
    let body = "";
    globalThis.fetch = async (input, init) => {
      target = String(input);
      body = String(init?.body ?? "");
      return Response.json({ events_received: 1 });
    };
    await deliverTripGuideLead({ pixelId, accessToken: "super-secret-token", version: "v23.0", testEventCode: "TEST42" }, {
      eventId: eventId.toUpperCase(), request, email: "traveler@example.test", phone: "", fullName: "Traveler", campaign: "gift_for_parents",
    });
    assert.equal(target, `https://graph.facebook.com/v23.0/${pixelId}/events`);
    assert.equal(target.includes("super-secret-token"), false);
    const params = new URLSearchParams(body);
    assert.equal(params.get("access_token"), "super-secret-token");
    assert.equal(params.get("test_event_code"), "TEST42");
    const event = JSON.parse(params.get("data") ?? "[]")[0];
    assert.equal(event.event_name, "Lead");
    assert.equal(event.event_id, eventId);
    assert.equal(event.action_source, "website");
    assert.equal(event.custom_data.campaign, "gift_for_parents");
    assert.equal(event.custom_data.value, 3000);
    assert.equal(event.custom_data.currency, "USD");
    assert.equal(event.user_data.fbp, "fb.1.1700000000.123");
    assert.equal(event.user_data.fbc, "fb.1.1700000000.IwAR_test");
    assert.equal(event.user_data.client_ip_address, "203.0.113.9");
    assert.equal(JSON.stringify(event).includes("traveler@example.test"), false);
    globalThis.fetch = async () => new Response("no", { status: 503 });
    await assert.rejects(() => deliverTripGuideLead({ pixelId, accessToken: "super-secret-token", version: "v23.0" }, {
      eventId, request, email: "traveler@example.test", phone: "", fullName: "Traveler",
    }));
  } finally { globalThis.fetch = original; }
});
