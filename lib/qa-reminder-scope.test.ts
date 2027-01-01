import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { databaseFixture, loadModule } from "../test-support/lead-fixture.ts";
import * as intake from "./qa-intake.ts";
import * as sessions from "./qa-sessions.ts";
import * as guide from "./trip-guide.ts";
import * as departures from "./trip-availability.ts";
import * as consultation from "./consultation.ts";

const start = Date.parse("2027-01-01T14:00:00Z");
const day = 86_400_000;
const stamp = () => ({ sentAt: new Date().toISOString(), messageId: crypto.randomUUID() });

async function fixture(t: TestContext) {
  t.mock.timers.enable({ apis: ["Date"], now: start });
  t.mock.method(globalThis, "fetch", () => { throw new Error("Offline fixtures only"); });
  const { sqlite, db } = databaseFixture();
  const env = {
    DB: db, SQUARE_ENV: "production", INQUIRY_REMINDERS_ENABLED: "true",
    MAILERSEND_API_TOKEN: "fixture", MAILERSEND_FROM_EMAIL: "sender@example.test",
    GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON: "fixture", CONSULTATION_CALENDAR_ID: "fixture",
  };
  const worker = { "cloudflare:workers": { env } };
  const tripStorage = await loadModule<Record<string, unknown>>("lib/trip-guide-storage.ts", worker);
  const dep = { ...worker, "./trip-guide-storage": tripStorage };
  const history = await loadModule<typeof import("./followup-history")>("lib/followup-history.ts", dep);
  const storage = await loadModule<Record<string, unknown>>("lib/qa-intake-storage.ts", dep);
  const inquiryStorage = await loadModule<Record<string, unknown>>("lib/inquiry-reminder-storage.ts", worker);
  const sent = { confirmations: [] as string[], sessions: [] as string[], subscriptions: [] as string[],
    guideReminders: [] as string[], guides: [] as string[], inquiries: [] as string[] };
  const record = (bucket: string[]) => async (input: {toEmail: string}) => { bucket.push(input.toEmail); return stamp(); };
  const dependencies = {
    ...dep, "./followup-history": history, "./trip-guide": guide, "./inquiry-reminder-storage": inquiryStorage,
    "./consultation-calendar": { hasBookedConsultation: async () => false },
    "./mailersend-transactional": { sendTripGuideEmailMessage: record(sent.guideReminders), sendInquiryReminderEmail: record(sent.inquiries) },
    "./mailerlite": { addConsentedSubscriber: async ({ email }: {email: string}) => { sent.subscriptions.push(email); return "synced"; } },
  };
  const qa = await loadModule<typeof import("./qa-intake-service")>("lib/qa-intake-service.ts", {
    ...dependencies, "./qa-intake-storage": storage, "./qa-sessions": sessions, "./qa-intake": intake,
    "./qa-intake-email": { sendQaConfirmationEmail: record(sent.confirmations), sendQaReminderEmail: record(sent.sessions) },
  });
  const regular = await loadModule<typeof import("./trip-guide-service")>("lib/trip-guide-service.ts", {
    ...dependencies, "./trip-guide-email": { sendTripGuideEmail: record(sent.guides) },
  });
  const reminders = await loadModule<typeof import("./trip-guide-reminders")>("lib/trip-guide-reminders.ts", {
    ...dependencies, "./trip-availability.ts": departures, "./consultation": consultation,
  });
  const inbox = await loadModule<{ loadLeadInbox(): Promise<{ leads: {email: string; contact_permission: number; followup_mode: string}[] }> }>("lib/lead-inbox.ts", {
    ...dependencies, "./qa-intake-storage": storage, "./inquiry-sales-storage": { ensureInquirySalesStorage: async () => {} },
  });
  const inquiries = await loadModule<typeof import("./inquiry-reminders")>("lib/inquiry-reminders.ts", dependencies);
  const signUp = (email: string, newsletterConsent = false, session = sessions.qaSessions[0]) => qa.saveQaIntake({
    fullName: "Sample Traveler", email, phone: "", trip: session.trip, interests: [], timing: "not_sure",
    partySize: "2", question: "", smsConsent: false, newsletterConsent, pagePath: "/qa", sessionDate: session.date,
    submissionId: crypto.randomUUID(), attribution: guide.emptyAttribution, referralCode: null,
  });
  const requestGuide = (email: string, consent = true) => regular.saveTripGuideLead({
    firstName: "Sample", email, phone: "", city: "Columbus", timing: "june_2027",
    source: "website", referralCode: null, marketingConsent: false, contactConsent: consent,
    submissionId: "website:" + crypto.randomUUID(), attribution: guide.emptyAttribution,
  });
  async function run(d: number) {
    const now = new Date(start + d * day);
    await reminders.sendDueTripGuideReminders(now);
    await inquiries.sendDueInquiryReminders(now);
  }
  return { sqlite, inbox, sent, signUp, requestGuide, run, qa, history, regular };
}

test("Q&A sends confirmation and one session reminder only, with independent newsletter permission", async t => {
  const f = await fixture(t);
  await f.signUp("qa@example.test");
  await f.signUp("news@example.test", true);
  await f.run(3);
  await f.run(7);
  const hourBefore = intake.reminderDueAt(sessions.qaSessions[0]);
  await f.qa.sendDueQaReminders(hourBefore);
  await f.qa.sendDueQaReminders(hourBefore);
  assert.deepEqual(f.sent.confirmations.sort(), ["news@example.test", "qa@example.test"]);
  assert.deepEqual(f.sent.sessions.sort(), ["news@example.test", "qa@example.test"]);
  assert.deepEqual(f.sent.subscriptions, ["news@example.test"]);
  assert.deepEqual(f.sent.inquiries, []);
  assert.deepEqual(f.sent.guides, []);
  assert.deepEqual(f.sent.guideReminders, []);
});

test("legacy Q&A preferences stay out of guide jobs and genuine guide and booking reminders still run", async t => {
  const f = await fixture(t);
  await f.signUp("legacy@example.test");
  f.sqlite.exec("UPDATE trip_guide_submission_preferences SET followup_mode='automatic', contact_consent=1");
  await f.requestGuide("guide@example.test");
  f.sqlite.prepare(`INSERT INTO booking_requests (trip_slug,full_name,email,departure,room_preference,party_size,contact_consent,booking_intent,square_environment,created_at)
    VALUES ('discover-southern-vietnam','Example','inquiry@example.test','2027-06-01','shared',1,1,'needs_information','production',?)`).run(new Date().toISOString());
  await f.run(3); await f.run(3); await f.run(7); await f.run(7);
  assert.deepEqual(f.sent.inquiries, ["inquiry@example.test", "inquiry@example.test"]);
  assert.deepEqual(f.sent.guideReminders, ["guide@example.test", "guide@example.test"]);
});

test("all 36 original Q&A sessions keep their date, trip and Meet URL with one reminder each", async t => {
  const f = await fixture(t);
  assert.equal(sessions.qaSessions.length, 36);
  for (const [i, session] of sessions.qaSessions.entries()) {
    await f.signUp(`session${i}@example.test`, false, session);
    const row = f.sqlite.prepare("SELECT trip,session_meet_url,reminder_due_at FROM qa_intake_details WHERE session_date=?").get(session.date)!;
    assert.equal(row.trip, session.trip);
    assert.equal(row.session_meet_url, session.meetUrl);
    assert.equal(row.reminder_due_at, intake.reminderDueAt(session).toISOString());
  }
  for (const session of sessions.qaSessions) {
    const due = intake.reminderDueAt(session);
    assert.equal((await f.qa.sendDueQaReminders(new Date(+due - 1000))).sent, 0);
    assert.equal((await f.qa.sendDueQaReminders(due)).sent, 1);
    assert.equal((await f.qa.sendDueQaReminders(due)).sent, 0);
  }
  assert.equal(new Set(f.sent.confirmations).size, 36);
  assert.equal(new Set(f.sent.sessions).size, 36);
  assert.equal(f.sent.subscriptions.length, 0);
});

test("a Q&A RSVP cannot restore declined contact, change guide timing or restart the guide clock", async t => {
  const f = await fixture(t);
  await f.requestGuide("guide@example.test");
  await f.requestGuide("declined@example.test", false);
  await f.requestGuide("future@example.test");
  f.sqlite.exec("UPDATE trip_guide_leads SET travel_timing='future' WHERE email='future@example.test'");
  const read = () => f.sqlite.prepare("SELECT email,source,travel_timing,contact_consented_at,guide_email_status,guide_email_message_id FROM trip_guide_leads ORDER BY email").all();
  const before = read();
  t.mock.timers.tick(2 * day);
  for (const row of before) await f.signUp(String(row.email));
  assert.deepEqual(read(), before);
  await f.run(3); await f.run(7);
  assert.deepEqual(f.sent.guideReminders, ["guide@example.test", "guide@example.test"]);
});

test("a genuine request after a Q&A starts its own guide clock", async t => {
  const f = await fixture(t);
  const email = "both@example.test";
  await f.signUp(email);
  t.mock.timers.tick(5 * day);
  await f.requestGuide(email);
  assert.deepEqual(f.sent.guides, [email]);
  await f.run(7);
  assert.deepEqual(f.sent.guideReminders, []);
  await f.run(8); await f.run(12);
  assert.deepEqual(f.sent.guideReminders, [email, email]);
});

test("inbox distinguishes historical session signups from independent guide requests in either order", async t => {
  const f = await fixture(t);
  await f.signUp("qa@example.test");
  f.sqlite.exec("UPDATE trip_guide_submission_preferences SET followup_mode='automatic',contact_consent=1");
  await f.requestGuide("first@example.test");
  await f.signUp("first@example.test");
  await f.signUp("second@example.test");
  await f.requestGuide("second@example.test");
  const rows = (await f.inbox.loadLeadInbox()).leads;
  assert.equal(rows.length, 3);
  for (const row of rows) {
    const qaOnly = row.email === "qa@example.test";
    assert.equal(row.contact_permission, qaOnly ? 0 : 1);
    assert.equal(row.followup_mode, qaOnly ? "qa_only" : "automatic");
  }
});
