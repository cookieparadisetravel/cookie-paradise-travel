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

test("SMS consent is stored only with a phone number, using the exact consent text", async () => {
  const f = await fixture();
  await f.save({ ...base(), phone: "(812) 555-0123", smsConsent: true });
  const row = f.sqlite.prepare("SELECT sms_consent, sms_consent_text, sms_consent_at FROM qa_intake_details").get() as Record<string, unknown>;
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
  assert.doesNotMatch(confirm.text, /no payment|booking is required|Privacy/i);
  assert.equal(calendar.tripPages.southern.path, "/southern-vietnam");
});
