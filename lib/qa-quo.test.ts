import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { databaseFixture, loadModule } from "../test-support/lead-fixture.ts";
import * as intake from "./qa-intake.ts";
import * as sessions from "./qa-sessions.ts";

const recipient = "+18125550123";
const date = sessions.qaSessions[0];
const due = intake.reminderDueAt(date);
type Scenario = "ready" | "wrong-line" | "missing-permission" | "restricted" | "unknown" | "stopped" | "timeout" | "rejected";
async function fixture(t: TestContext, scenario: Scenario = "ready") {
  const { sqlite, db } = databaseFixture();
  const env = { DB: db, SQUARE_ENV: "production", INQUIRY_REMINDERS_ENABLED: "true", QA_QUO_SMS_ENABLED: "true", QUO_API_KEY: "fixture" };
  const calls: string[] = [];
  const sent: { from: string; to: string[]; content: string }[] = [];
  t.mock.method(globalThis, "fetch", async (address: URL | string, init: RequestInit) => {
    const url = new URL(address);
    assert.equal(init.redirect, "manual");
    assert.equal(url.origin, "https://api.quo.com");
    const headers = new Headers(init.headers);
    assert.equal(headers.get("Authorization"), "fixture");
    assert.equal(headers.get("Quo-Api-Version"), "2026-03-30");
    calls.push(url.pathname);
    if (url.pathname === "/phone-numbers") return Response.json({ data: [{
      id: "PNfixture", phoneNumber: scenario === "wrong-line" ? "+18125550199" : "+18129004334",
      // Quo omits restrictions unless the request explicitly includes them.
      restrictions: url.searchParams.get("include") !== "restrictions" || scenario === "missing-permission"
        ? undefined : { messaging: { US: scenario === "restricted" ? "blocked" : "unrestricted" } },
    }] });
    if (url.pathname === "/opt-outs") {
      assert.equal(url.searchParams.get("phoneNumber"), recipient);
      return Response.json({ data: scenario === "unknown" ? [] : [{ phoneNumber: recipient, optedOut: scenario === "stopped" }] });
    }
    assert.equal(url.pathname, "/messages");
    assert.equal(init.method, "POST");
    sent.push(JSON.parse(String(init.body)));
    if (scenario === "timeout") throw new Error("Unknown delivery");
    if (scenario === "rejected") return new Response(null, { status: 403 });
    return Response.json({ data: { id: "ACfixture", status: "queued" } }, { status: 202 });
  });
  const api = await loadModule<typeof import("./qa-quo")>("lib/qa-quo.ts", {
    "cloudflare:workers": { env }, "./qa-intake": intake, "./qa-sessions": sessions,
    "./qa-intake-storage": { ensureQaIntakeStorage: async () => {} },
  });
  sqlite.prepare(`INSERT INTO trip_guide_leads(id,first_name,email,city,travel_timing,source,contact_consented_at,stop_token,created_at)
    VALUES ('sample','Test','qa@example.test','Test','not_sure','website','','fixture',?)`).run(due.toISOString());
  sqlite.prepare(`INSERT INTO trip_guide_submissions(id,lead_id,source,form_id,created_at)
    VALUES ('session','sample','website','qa_intake',?)`).run(due.toISOString());
  sqlite.prepare(`INSERT INTO qa_intake_details(submission_id,trip,session_date,session_meet_url,sms_consent,sms_consent_text,sms_consent_at)
    VALUES ('session',?,?,?,1,?,?)`).run(date.trip, date.date, date.meetUrl, intake.qaSmsConsentText, due.toISOString());
  sqlite.prepare(`INSERT INTO qa_sms_reminders(submission_id,phone,session_date,due_at) VALUES ('session',?,?,?)`)
    .run(recipient, date.date, due.toISOString());
  const status = () => sqlite.prepare("SELECT status FROM qa_sms_reminders").get()!.status;
  return { sqlite, sent, calls, api, env, status };
}

test("no provider requests or signup option when either switch or the key is missing", async t => {
  const f = await fixture(t);
  for (const key of ["QUO_API_KEY", "QA_QUO_SMS_ENABLED", "INQUIRY_REMINDERS_ENABLED", "SQUARE_ENV"] as const) {
    const old = f.env[key];
    f.env[key] = "";
    assert.equal(await f.api.qaTextingReady(), false);
    await f.api.sendDueQaTexts(due);
    f.env[key] = old;
  }
  assert.deepEqual(f.calls, []);
});

for (const mode of ["wrong-line", "missing-permission", "restricted"] as const) {
  test("no SMS offer for " + mode, async t => {
    const f = await fixture(t, mode);
    assert.equal(await f.api.qaTextingReady(), false);
    await f.api.sendDueQaTexts(due);
    assert.deepEqual(f.calls, ["/phone-numbers"]);
  });
}

test("a single session reminder uses the travel inbox, approved Meet URL and original recipient", async t => {
  const f = await fixture(t);
  assert.equal(await f.api.qaTextingReady(), true);
  await f.api.sendDueQaTexts(new Date(+due - 1));
  assert.equal(f.sent.length, 0);
  await Promise.all([f.api.sendDueQaTexts(due), f.api.sendDueQaTexts(due)]);
  await f.api.sendDueQaTexts(due);
  assert.deepEqual(f.calls, ["/phone-numbers", "/opt-outs", "/messages"]);
  assert.deepEqual(f.sent, [{ from: "PNfixture", to: [recipient],
    content: `Cookie Paradise Travel: Southern Vietnam Q&A today at 7 PM ET. Join ${date.meetUrl} Reply STOP to opt out.` }]);
  assert.equal(f.status(), "accepted");
});

for (const mode of ["unknown", "stopped", "timeout", "rejected"] as const) {
  test("do not send against preferences or replay uncertain messages, " + mode, async t => {
    const f = await fixture(t, mode);
    await f.api.sendDueQaTexts(due);
    await f.api.sendDueQaTexts(due);
    assert.equal(f.sent.length, ["unknown", "stopped"].includes(mode) ? 0 : 1);
    assert.equal(f.status(), mode === "stopped" ? "skipped" : "review");
  });
}

test("never send after withdrawal, on old consent, or once the session starts", async t => {
  const f = await fixture(t);
  f.sqlite.exec("UPDATE qa_intake_details SET sms_consent=0");
  await f.api.sendDueQaTexts(due);
  f.sqlite.exec("UPDATE qa_intake_details SET sms_consent=1,sms_consent_text='old'");
  await f.api.sendDueQaTexts(due);
  f.sqlite.prepare("UPDATE qa_intake_details SET sms_consent_text=?").run(intake.qaSmsConsentText);
  await f.api.sendDueQaTexts(sessions.sessionStart(date));
  assert.deepEqual(f.calls, ["/phone-numbers"]);
  assert.equal(f.status(), "skipped");
});

test("the owner can distinguish missing configuration and a disabled switch without a provider call", async t => {
  const f = await fixture(t);
  f.env.QUO_API_KEY = "";
  assert.match((await f.api.qaSmsOwnerStatus()).message, /QUO_API_KEY/);
  f.env.QUO_API_KEY = "fixture";
  f.env.QA_QUO_SMS_ENABLED = "false";
  assert.match((await f.api.qaSmsOwnerStatus()).message, /QA_QUO_SMS_ENABLED/);
  assert.equal(await f.api.qaTextingReady(), false);
  assert.deepEqual(f.calls, []);
});

test("owner status checks only the business line and never exposes the key or provider body", async t => {
  const f = await fixture(t);
  f.env.QA_QUO_SMS_ENABLED = "true\n";
  const privateValue = "synthetic-private-key";
  f.env.QUO_API_KEY = privateValue;
  const statuses = [401,403,429,503,200];
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.origin + url.pathname, "https://api.quo.com/phone-numbers");
    assert.equal(url.searchParams.get("phoneNumber"), "+18129004334");
    assert.equal(url.searchParams.get("include"), "restrictions");
    assert.equal(init.method ?? "GET", "GET");
    const status = statuses.shift();
    return Response.json({ error: privateValue }, { status });
  });
  for (const expected of [/401/, /403/, /429/, /503/, /unexpected/]) {
    const result = await f.api.qaSmsOwnerStatus();
    assert.equal(result.ready, false);
    assert.match(result.message, expected);
    assert.ok(!JSON.stringify(result).includes(privateValue));
    assert.equal(await f.api.qaTextingReady(), false);
  }
  assert.deepEqual(statuses, []);
  assert.equal(f.sent.length, 0);
});

test("owner status verifies a permitted line without sending a message or exposing credentials", async t => {
  const f = await fixture(t);
  const result = await f.api.qaSmsOwnerStatus();
  assert.equal(result.ready, true);
  assert.ok(!JSON.stringify(result).includes("fixture"));
  assert.equal(await f.api.qaTextingReady(), true);
  assert.deepEqual(f.calls, ["/phone-numbers"]);
  assert.equal(f.sent.length, 0);
});

for (const target of ["/phone-numbers", "/opt-outs", "/messages"]) {
  test("Quo redirects stop at " + target + " without forwarding credentials or retrying", async t => {
    const f = await fixture(t);
    const original = globalThis.fetch;
    const visits: string[] = [];
    t.mock.method(globalThis, "fetch", async (input: URL | string, init: RequestInit) => {
      const url = new URL(input);
      visits.push(url.origin + url.pathname);
      assert.equal(init.redirect, "manual");
      if (url.pathname !== target) return original(input, init);
      return Response.redirect("https://other.example.test/redirected", 307);
    });
    const owner = await f.api.qaSmsOwnerStatus();
    assert.equal(owner.ready, target !== "/phone-numbers");
    if (!owner.ready) assert.match(owner.message, /307/);
    await f.api.sendDueQaTexts(due);
    await f.api.sendDueQaTexts(due);
    const steps = ["/phone-numbers", "/opt-outs", "/messages"];
    assert.deepEqual(visits, steps.slice(0, steps.indexOf(target) + 1).map(path => "https://api.quo.com" + path));
    assert.equal(f.status(), target === "/phone-numbers" ? "pending" : "review");
    assert.equal(f.sent.length, 0);
  });
}
