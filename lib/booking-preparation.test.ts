import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { loadModule } from "../test-support/lead-fixture.ts";
import * as preparation from "./booking-preparation.ts";
import * as visa from "./visa-information.ts";
import { travelDisclosureText } from "./travel-disclosures.ts";

test("visa and flight completion require every expected traveler", () => {
  const row = { booking_id: 1, traveler_id: 1, visa_status: "approved", flight_status: "confirmed" };
  assert.equal(preparation.preparationProgress([row], 1).visa.state, "complete");
  assert.equal(preparation.preparationProgress([row], 1).flights.state, "complete");
  assert.equal(preparation.preparationProgress([row], 2).visa.state, "pending");
  assert.equal(preparation.preparationProgress([], 0).flights.state, "pending");
  assert.equal(preparation.preparationProgress([row, { ...row, traveler_id: 2 }], 1).visa.state, "error");
  const pending = preparation.preparationProgress([{ ...row, visa_status: "submitted", flight_status: "booked" }], 1);
  assert.equal(pending.visa.state, "pending");
  assert.match(pending.visa.detail, /awaiting approval/);
  assert.equal(pending.flights.state, "pending");
});

test("checked flights require both directions and strict input", () => {
  const input = { travelerId: 1, status: "confirmed", arrivalDetails: "Arrive SGN June 1", departureDetails: "Depart DAD June 8", notes: "", version: 0 };
  assert.equal(preparation.flightUpdateSchema.safeParse(input).success, true);
  assert.equal(preparation.flightUpdateSchema.safeParse({ ...input, arrivalDetails: " " }).success, false);
  assert.equal(preparation.flightUpdateSchema.safeParse({ ...input, passportNumber: "secret" }).success, false);
});

test("checklist is personalized, escapes names and has no fabricated affiliate links", () => {
  const email = preparation.buildPreparationEmail({ firstName: '<script>alert("x")</script>', departure: "2027-06-01" });
  assert.match(email.text, /June 1, 2027/);
  assert.match(email.text, /secure information request/);
  assert.match(email.text, /eye mask.*neck pillow.*earplugs/);
  assert.doesNotMatch(email.html, /<script>|amzn\.to|amazon\.com/);
  assert.match(email.html, /&lt;script&gt;/);
});

async function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE booking_requests(id INTEGER PRIMARY KEY,departure TEXT,square_environment TEXT,status TEXT,square_deposit_invoice_status TEXT);
    CREATE TABLE travelers(id INTEGER PRIMARY KEY,booking_request_id INTEGER,first_name TEXT,last_name TEXT,email TEXT,traveler_type TEXT,guardian_legal_name TEXT);
    CREATE TABLE visa_information_submissions(traveler_id INTEGER,booking_id INTEGER,status TEXT,answers TEXT);
    INSERT INTO booking_requests VALUES(1,'2027-06-01','production','reserved','partially_paid'),(2,'2027-12-27','sandbox','reserved','paid');
    INSERT INTO travelers VALUES(1,1,'Test','Traveler','test@example.test','adult',NULL),(2,2,'Other','Traveler','other@example.test','adult',NULL);
    INSERT INTO visa_information_submissions VALUES(1,1,'approved','PRIVATE PASSPORT');`);
  function prepare(sql: string) {
    let params: unknown[] = [];
    return {
      bind(...values: unknown[]) { params = values; return this; },
      execute() { const statement = sqlite.prepare(sql); return statement.columns().length ? { results: statement.all(...params as never[]), meta: { changes: 0 } } : { results: [], meta: { changes: Number(statement.run(...params as never[]).changes) } }; },
      async run() { return this.execute(); },
      async first() { return sqlite.prepare(sql).get(...params as never[]) ?? null; },
      async all() { return { results: sqlite.prepare(sql).all(...params as never[]) }; },
    };
  }
  const db = { prepare, async batch(statements: ReturnType<typeof prepare>[]) { sqlite.exec("BEGIN"); try { const results = statements.map(s => s.execute()); sqlite.exec("COMMIT"); return results; } catch (e) { sqlite.exec("ROLLBACK"); throw e; } } };
  const storage = await loadModule<typeof import("./booking-preparation-storage")>("lib/booking-preparation-storage.ts", { "./visa-information-storage": { visaDb: async () => db } });
  const access = { owner: true };
  const mail = { configured: true, fail: false, calls: [] as Record<string, unknown>[] };
  const stubs = {
    "@/lib/booking-preparation": preparation, "@/lib/booking-preparation-storage": storage,
    "@/lib/visa-information": visa, "@/lib/owner-auth": { requireOwner: async () => access.owner ? { email: "owner@example.test" } : null },
    "@/lib/travel-disclosures": { travelDisclosureText }, zod: { z },
    "@/lib/mailersend-transactional": { transactionalEmailConfigured: () => mail.configured, sendPreparationEmail: async (input: Record<string, unknown>) => { mail.calls.push(input); if (mail.fail) throw new Error("PRIVATE PROVIDER ERROR"); return { sentAt: new Date().toISOString(), messageId: "synthetic" }; } },
  };
  const route = await loadModule<typeof import("../app/api/admin/inquiries/[id]/preparation/route")>("app/api/admin/inquiries/[id]/preparation/route.ts", stubs);
  const email = await loadModule<typeof import("../app/api/admin/inquiries/[id]/preparation/email/route")>("app/api/admin/inquiries/[id]/preparation/email/route.ts", stubs);
  const context = (id = "1") => ({ params: Promise.resolve({ id }) });
  const request = (body: unknown, origin = "https://example.test") => new Request("https://example.test/api/admin/inquiries/1/preparation", { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(body) });
  const flight = { travelerId: 1, status: "confirmed", arrivalDetails: "Arrival", departureDetails: "Return", notes: "", version: 0 };
  return { sqlite, storage, route, email, access, mail, context, request, flight };
}

test("flight writes are owner-only, same-origin, scoped and protected against stale overwrites", async () => {
  const f = await fixture();
  try {
    f.access.owner = false;
    assert.equal((await f.route.POST(f.request(f.flight), f.context())).status, 403);
    assert.equal((await f.route.GET(new Request("https://example.test"), f.context())).status, 403);
    f.access.owner = true;
    assert.equal((await f.route.POST(f.request(f.flight, "https://evil.test"), f.context())).status, 403);
    assert.equal((await f.route.POST(f.request({ ...f.flight, travelerId: 2 }), f.context())).status, 404);
    assert.equal((await f.route.POST(f.request({ ...f.flight, departureDetails: "" }), f.context())).status, 400);
    assert.equal((await f.route.POST(f.request(f.flight), f.context())).status, 200);
    assert.equal((await f.route.POST(f.request(f.flight), f.context())).status, 409);
    assert.equal((await f.route.POST(f.request({ ...f.flight, status: "researching", version: 1 }), f.context())).status, 200);
    const rows = await f.storage.loadPreparationStatuses(1);
    assert.deepEqual(rows.map(row => ({ ...row })), [{ booking_id: 1, traveler_id: 1, visa_status: "approved", flight_status: "researching" }]);
    const response = await f.route.GET(new Request("https://example.test"), f.context());
    const body = await response.text();
    assert.match(body, /CST 2176084-40/);
    assert.doesNotMatch(body, /PRIVATE PASSPORT|other@example/);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  } finally { f.sqlite.close(); }
});

test("checklist sending checks owner, recipient, booking and idempotency", async () => {
  const f = await fixture();
  try {
    const input = { travelerId: 1, operationId: crypto.randomUUID(), expectedEmail: "test@example.test" };
    f.access.owner = false;
    assert.equal((await f.email.POST(f.request(input), f.context())).status, 403);
    f.access.owner = true;
    assert.equal((await f.email.POST(f.request(input, "https://evil.test"), f.context())).status, 403);
    assert.equal((await f.email.POST(f.request({ ...input, expectedEmail: "changed@example.test" }), f.context())).status, 409);
    assert.equal((await f.email.POST(f.request({ ...input, travelerId: 2 }), f.context())).status, 404);
    assert.equal((await f.email.POST(f.request({ ...input, travelerId: 2, expectedEmail: "other@example.test" }), f.context("2"))).status, 409);
    assert.equal(f.mail.calls.length, 0);
    assert.equal((await f.email.POST(f.request(input), f.context())).status, 200);
    assert.equal((await f.email.POST(f.request(input), f.context())).status, 200);
    assert.equal(f.mail.calls.length, 1);
    assert.equal(f.mail.calls[0].toEmail, "test@example.test");
    assert.equal((await f.email.POST(f.request({ ...input, operationId: crypto.randomUUID() }), f.context())).status, 409);
  } finally { f.sqlite.close(); }
});

test("uncertain email delivery stays visible and is never retried automatically", async () => {
  const f = await fixture();
  try {
    f.mail.fail = true;
    const input = { travelerId: 1, operationId: crypto.randomUUID(), expectedEmail: "test@example.test" };
    const response = await f.email.POST(f.request(input), f.context());
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /PRIVATE PROVIDER/);
    assert.equal((await f.email.POST(f.request(input), f.context())).status, 409);
    assert.equal(f.mail.calls.length, 1);
    assert.equal(f.sqlite.prepare("SELECT status FROM preparation_emails").get()?.status, "unconfirmed");
  } finally { f.sqlite.close(); }
});
