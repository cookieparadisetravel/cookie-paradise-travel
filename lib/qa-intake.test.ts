import assert from "node:assert/strict";
import test from "node:test";
import { databaseFixture, loadModule } from "../test-support/lead-fixture.ts";
import * as intake from "./qa-intake.ts";
import * as sessions from "./qa-sessions.ts";
import * as guide from "./trip-guide.ts";
import * as calendar from "./trip-calendar.ts";

const uuid = () => crypto.randomUUID();

async function fixture() {
  const f = databaseFixture();
  const runtime: Record<string, unknown> = {
    DB: f.db, SQUARE_ENV: "production", INQUIRY_REMINDERS_ENABLED: "true",
    MAILERSEND_API_TOKEN: "test", MAILERSEND_FROM_EMAIL: "test@example.test",
    OWNER_NOTIFICATION_EMAIL: "trung@example.test",
  };
  const tripStorage = await loadModule<{ ensureTripGuideStorage(): Promise<void> }>("lib/trip-guide-storage.ts", { "cloudflare:workers": { env: runtime } });
  const storage = await loadModule<{ ensureQaIntakeStorage(): Promise<void> }>("lib/qa-intake-storage.ts", {
    "cloudflare:workers": { env: runtime }, "./trip-guide-storage": tripStorage,
  });
  const emails: Record<string, unknown>[] = [];
  const ownerEmails: Record<string, unknown>[] = [];
  const subscriptions: unknown[] = [];
  const service = await loadModule<typeof import("./qa-intake-service")>("lib/qa-intake-service.ts", {
    "cloudflare:workers": { env: runtime },
    "./mailerlite": { addConsentedSubscriber: async (input: unknown) => { subscriptions.push(input); return "synced"; } },
    "./mailersend-transactional": { sendTripGuideEmailMessage: async (input: Record<string, unknown>) => { ownerEmails.push(input); return { sentAt: "2027-01-01T12:00:00Z", messageId: "owner" }; } },
    "./trip-guide": guide,
    "./followup-history": { ensureFollowupHistoryStorage: async () => {} },
    "./qa-sessions": sessions,
    "./qa-intake": intake,
    "./qa-intake-storage": storage,
    "./qa-intake-email": {
      sendQaConfirmationEmail: async (input: Record<string, unknown>) => { emails.push({ kind: "confirm", ...input }); return { sentAt: "2027-01-01T12:00:00Z", messageId: "confirm" }; },
      sendQaReminderEmail: async (input: Record<string, unknown>) => { emails.push({ kind: "remind", ...input }); return { sentAt: "2027-01-14T23:00:00Z", messageId: "remind" }; },
    },
  });
  return { ...f, runtime, save: service.saveQaIntake, remind: service.sendDueQaReminders, emails, ownerEmails, subscriptions };
}

const base = () => ({
  fullName: "Alex Morgan",
  email: "alex@example.test",
  phone: "",
  trip: "southern" as const,
  interests: ["Food"] as intake.QaInterest[],
  timing: "not_sure",
  partySize: "2" as const,
  question: "How long is the Mekong day?",
  smsConsent: false,
  newsletterConsent: false,
  pagePath: "/southern-vietnam",
  sessionDate: "2027-01-14",
  submissionId: uuid(),
  attribution: { ...guide.emptyAttribution, utmCampaign: "qa-january" },
  referralCode: null,
});

test("Q&A intake stores answers, skips MailerLite without newsletter consent, and confirms delivery only when accepted", async () => {
  const f = await fixture();
  const result = await f.save(base());
  assert.equal(result.emailStatus, "sent");
  assert.equal(f.emails.filter(item => item.kind === "confirm").length, 1);
  assert.equal(f.subscriptions.length, 0);
  const row = f.sqlite.prepare("SELECT * FROM qa_intake_details").get() as Record<string, unknown>;
  assert.equal(row.page_path, "/southern-vietnam");
  assert.equal(row.trip, "southern");
  assert.equal(row.session_date, "2027-01-14");
  assert.equal(row.interests, "Food");
  assert.equal(row.party_size, "2");
  assert.equal(row.question, "How long is the Mekong day?");
  assert.equal(row.sms_consent, 0);
  assert.equal(row.newsletter_consent, 0);
  assert.equal(f.sqlite.prepare("SELECT followup_mode FROM trip_guide_submission_preferences").get()!.followup_mode, "automatic");
  assert.equal(f.sqlite.prepare("SELECT utm_campaign FROM trip_guide_submissions").get()!.utm_campaign, "qa-january");
});

test("a returning email saves the new answers and sends another confirmation", async () => {
  const f = await fixture();
  await f.save(base());
  const second = await f.save({ ...base(), fullName: "Alex Morgan Lee", question: "Can we add a free day?", newsletterConsent: true, submissionId: uuid() });
  assert.equal(second.created, false);
  assert.equal(second.emailStatus, "sent");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads").get()!.n, 1);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM qa_intake_details").get()!.n, 2);
  assert.equal(f.sqlite.prepare("SELECT first_name FROM trip_guide_leads").get()!.first_name, "Alex Morgan Lee");
  assert.equal(f.emails.filter(item => item.kind === "confirm").length, 2);
  assert.equal(f.subscriptions.length, 1);
  const latest = f.sqlite.prepare("SELECT question, newsletter_consent, newsletter_consent_text FROM qa_intake_details ORDER BY rowid DESC").get() as Record<string, unknown>;
  assert.equal(latest.question, "Can we add a free day?");
  assert.equal(latest.newsletter_consent, 1);
  assert.equal(latest.newsletter_consent_text, intake.qaNewsletterConsentText);
});

test("only fresh, session-specific consent queues one text for the original phone", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-01T14:00:00Z") });
  const f = await fixture();
  await f.save({ ...base(), phone: "(812) 555-0123", smsConsent: true });
  assert.equal(f.sqlite.prepare("SELECT sms_consent FROM qa_intake_details").get()!.sms_consent, 0);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM qa_sms_reminders").get()!.n, 0);
  const opted = { ...base(), phone: "(812) 555-0123", smsConsent: true, smsSessionDate: "2027-01-14" };
  await f.save(opted);
  await f.save({ ...opted, submissionId: uuid() });
  await f.save({ ...base(), phone: "(812) 555-0199" });
  const jobs = f.sqlite.prepare("SELECT * FROM qa_sms_reminders").all();
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].phone, "+18125550123");
  assert.equal(jobs[0].due_at, "2027-01-14T23:00:00.000Z");
  const row = f.sqlite.prepare("SELECT sms_consent, sms_consent_text, sms_consent_at FROM qa_intake_details WHERE submission_id=?").get(opted.submissionId) as Record<string, unknown>;
  assert.equal(row.sms_consent, 1);
  assert.equal(row.sms_consent_text, intake.qaSmsConsentText);
  assert.ok(row.sms_consent_at);
});

test("the hourly reminder sends once about an hour before the chosen session", async () => {
  const f = await fixture();
  await f.save(base());
  f.emails.length = 0;
  const before = await f.remind(new Date("2027-01-14T22:30:00.000Z"));
  assert.equal(before.sent, 0);
  const due = await f.remind(new Date("2027-01-14T23:00:00.000Z"));
  assert.equal(due.sent, 1);
  const again = await f.remind(new Date("2027-01-14T23:30:00.000Z"));
  assert.equal(again.sent, 0);
  assert.equal(f.emails.filter(item => item.kind === "remind").length, 1);
});

test("confirmation and reminder copy stay specific and do not promise a sales call", async () => {
  const email = await loadModule<typeof import("./qa-intake-email")>("lib/qa-intake-email.ts", {
    "./qa-sessions": sessions,
    "./qa-intake": { ...intake, itineraryPdfForTrip: intake.itineraryPdfForTrip, qaTripLabel: intake.qaTripLabel },
    "./mailersend-transactional": { sendTripGuideEmailMessage: async () => ({ sentAt: "", messageId: null }) },
  });
  const session = sessions.qaSessions[0];
  const confirm = email.buildQaConfirmationEmail({ firstName: "Alex", trip: "southern", pagePath: "/southern-vietnam", session });
  const remind = email.buildQaReminderEmail({ firstName: "Alex", trip: "southern", session });
  const northern = email.buildQaConfirmationEmail({ firstName: "Alex", trip: "northern", pagePath: "/northern-vietnam", session: sessions.qaSessions[1] });
  assert.equal(confirm.subject, "You're in for the Discover Southern Vietnam Q&A");
  assert.equal(remind.subject, "See you in an hour!");
  assert.equal(confirm.text, [
    "Hi Alex,",
    "",
    "Thanks for reaching out! I'm glad you're curious about Discover Southern Vietnam.",
    "",
    "Our next free Q&A is Thursday, January 14 at 7:00 PM ET on Google Meet. Bring any questions, big or small, and I'll walk you through the trip.",
    "",
    "Join here: https://meet.google.com/spa-zvom-yco",
    `Save it to your calendar: ${sessions.googleCalendarUrl(session)}`,
    "",
    "Want a first taste? Here's the day-by-day itinerary: https://cookieparadisetravel.com/discover-southern-vietnam-itinerary.pdf",
    "",
    "See you there,",
    "Trung Le",
    "Cookie Paradise Travel Company",
    "Take a bite of Việt Nam!",
  ].join("\n"));
  assert.equal(remind.text, [
    "Hi Alex,",
    "",
    "Our Discover Southern Vietnam Q&A starts in about an hour, at 7:00 PM ET. Grab a coffee and bring your questions. I'm looking forward to meeting you.",
    "",
    "Join here: https://meet.google.com/spa-zvom-yco",
    "",
    "Can't make it? Just reply with your question and I'll answer it.",
    "",
    "See you soon,",
    "Trung Le",
    "Cookie Paradise Travel Company",
    "Take a bite of Việt Nam!",
  ].join("\n"));
  assert.match(northern.text, /discover-northern-vietnam-itinerary\.pdf/);
  const winter = email.buildQaConfirmationEmail({ firstName: "Alex", trip: "southern", pagePath: "/southern-vietnam", timing: "2027-12-27", session });
  const northToSouth = email.buildQaConfirmationEmail({ firstName: "Alex", trip: "inDepth", pagePath: "/vietnam-north-to-south", session: sessions.qaSessions[2] });
  assert.match(winter.text, /winter-southern-vietnam-itinerary-all-meals\.pdf/);
  assert.match(northToSouth.text, /vietnam-north-to-south-14-day-itinerary\.pdf/);
  const cruise = email.buildQaConfirmationEmail({ firstName: "Alex", trip: "pandaw", pagePath: "/winter-vietnam", session });
  assert.match(cruise.subject, /Pandaw river cruise inquiry/);
  for (const content of [cruise.text, cruise.html]) {
    assert.match(content, /cookieparadisetravel\.com\/pandaw-river-cruises/);
    assert.doesNotMatch(content, /Q&|Google Meet|meet\.google|calendar\.google|\.pdf/);
  }
  assert.doesNotMatch(confirm.text, /no payment|booking is required|Privacy/i);
  assert.equal(calendar.tripPages.southern.path, "/southern-vietnam");
});

async function draftFixture() {
  const f = await fixture();
  const drafts = await loadModule<typeof import("./qa-drafts")>("lib/qa-drafts.ts", {
    "cloudflare:workers": { env: f.runtime }, "zod": await import("zod"),
    "./qa-intake": intake, "./qa-intake-storage": { ensureQaIntakeStorage: async () => {} },
  });
  const route = await loadModule<typeof import("../app/api/qa-intake/draft/route")>("app/api/qa-intake/draft/route.ts", {
    "cloudflare:workers": { env: { ...f.runtime, TURNSTILE_SECRET_KEY: "test-only" } },
    "@/lib/lead-request": await import("./lead-request.ts"), "@/lib/qa-drafts": drafts,
  });
  const data = { fullName: "Alex Lee", email: "Alex@Example.test", submissionId: uuid(), writeKey: uuid(), revision: 1 };
  const post = async (body: unknown, origin = "https://example.test") => route.POST(new Request("https://example.test/api/qa-intake/draft", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
  }));
  return { ...f, ...drafts, data, post };
}

test("Pandaw saves a cruise inquiry without inheriting land departures, guides or reminders", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-02T14:00:00Z") });
  assert.deepEqual(intake.qaTripChoices.map(choice => choice.id), intake.qaIntakeTrips);
  assert.equal(intake.qaTripLabel("pandaw"), "Pandaw river cruises");
  assert.deepEqual(intake.departuresForTrip("pandaw"), []);
  assert.equal(intake.itineraryPdfForTrip("pandaw", "/winter-vietnam"), undefined);
  const f = await draftFixture();
  const draft = f.qaDraftSchema.parse({ ...f.data, trip: "pandaw", timing: "2028" });
  await f.saveQaDraft(draft, true);
  assert.equal((await f.listQaDrafts())[0].trip, "pandaw");
  const result = await f.save({
    ...base(), submissionId: draft.submissionId, email: draft.email, trip: "pandaw", timing: draft.timing,
    phone: "3175550123", smsConsent: true, smsSessionDate: "2027-01-14",
  });
  assert.equal(result.sessionDate, "");
  assert.equal((await f.listQaDrafts()).length, 0);
  const row = f.sqlite.prepare("SELECT * FROM qa_intake_details").get()!;
  assert.equal(row.trip, "pandaw");
  assert.equal(row.timing, "2028");
  assert.equal(row.session_meet_url, "");
  assert.equal(row.reminder_status, "skipped");
  assert.equal(row.sms_consent, 0);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM qa_sms_reminders").get()!.n, 0);
  assert.equal(f.sqlite.prepare("SELECT followup_mode FROM trip_guide_submission_preferences").get()!.followup_mode, "manual");
  assert.equal(f.emails.length, 1);
  assert.equal(f.emails[0].trip, "pandaw");
  assert.equal(f.emails[0].session, undefined);
  assert.equal(f.ownerEmails[0].subject, "New Pandaw river cruise inquiry");
  assert.equal(f.subscriptions.length, 0);
});

test("partial forms need a name, valid email and verified first write, with no marketing or confirmation", async t => {
  const f = await draftFixture();
  let checks = 0;
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    checks++;
    const token = (options.body as URLSearchParams).get("response");
    return Response.json({ hostname: "example.test", action: token, success: true });
  });
  const body = { ...f.data, turnstileToken: "qa_draft" };
  for (const values of [{ fullName: " " }, { email: "" }, { email: "a@" }, { newsletterConsent: true }, { smsConsent: true }]) {
    assert.equal((await f.post({ ...body, ...values })).status, 400);
  }
  assert.equal((await f.post(body, "https://elsewhere.test")).status, 403);
  assert.equal((await f.post({ ...body, website: "spam" })).status, 200);
  assert.equal((await f.post(f.data)).status, 409);
  assert.equal(checks, 0);
  assert.equal((await f.post({ ...body, turnstileToken: "qa_intake" })).status, 403);
  assert.equal((await f.listQaDrafts()).length, 0);
  assert.equal((await f.post({ ...body, phone: "555" })).status, 200);
  const row = (await f.listQaDrafts())[0];
  assert.equal(row.full_name, "Alex Lee");
  assert.equal(row.email, "alex@example.test");
  assert.equal(row.phone, "");
  assert.equal("key_hash" in row, false);
  for (const table of ["trip_guide_leads", "trip_guide_submissions", "qa_intake_details"]) {
    assert.equal(f.sqlite.prepare(`SELECT COUNT(*) n FROM ${table}`).get()?.n, 0);
  }
  assert.equal(f.emails.length + f.ownerEmails.length + f.subscriptions.length, 0);
});

test("draft updates belong to one form, reject stale writes and disappear on final submission", async () => {
  const f = await draftFixture();
  assert.equal(await f.saveQaDraft(f.qaDraftSchema.parse(f.data), true), true);
  const update = { ...f.data, revision: 3, phone: "317-555-0123", trip: "southern", partySize: "2", interests: ["Nature and walking"] };
  assert.equal((await f.post({ ...update, writeKey: uuid() })).status, 409);
  assert.equal((await f.post(update)).status, 200);
  assert.equal((await f.post({ ...f.data, revision: 2 })).status, 409);
  const rows = await f.listQaDrafts();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].phone, update.phone);
  assert.equal(rows[0].interests, "Nature and walking");
  await f.save({ ...base(), submissionId: f.data.submissionId });
  assert.equal((await f.listQaDrafts()).length, 0);
  assert.equal(await f.saveQaDraft(f.qaDraftSchema.parse({ ...update, revision: 4 }), true), false);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM qa_intake_drafts").get()?.n, 0);
  assert.equal(f.emails.filter(m => m.kind === "confirm").length, 1);
});

test("draft queue shows a single latest contact per email and expires old drafts", async () => {
  const f = await draftFixture();
  await f.saveQaDraft(f.qaDraftSchema.parse(f.data), true);
  await f.saveQaDraft(f.qaDraftSchema.parse({ ...f.data, submissionId: uuid(), writeKey: uuid() }), true);
  assert.equal((await f.listQaDrafts()).length, 1);
  f.sqlite.exec("UPDATE qa_intake_drafts SET updated_at='2020-01-01T00:00:00.000Z'");
  assert.equal((await f.listQaDrafts()).length, 0);
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) n FROM qa_intake_drafts").get()?.n, 0);
});
