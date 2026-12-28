import * as agreements from "./traveler-agreement.ts";
import * as residency from "./residency-review.ts";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import ts from "typescript";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "../db/schema.ts";
import * as squareConfig from "./square-config.ts";
import { autopayScheduleFingerprint } from "./square-autopay.ts";

// Load the actual Worker modules with isolated Cloudflare/provider dependencies.
// No network requests, customer emails, or real databases are used in these tests.
type Stubs = Record<string, Record<string, unknown>>;
async function loadWorkerModule(file: string, stubs: Stubs): Promise<Record<string, (...args: never[]) => Promise<unknown>>> {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const key = `__squareEnvironmentTest_${crypto.randomUUID()}`;
  const globals = globalThis as unknown as Record<string, unknown>;
  globals[key] = stubs;
  let code = outputText;
  const parsed = ts.createSourceFile(file, outputText, ts.ScriptTarget.ESNext, true);
  for (const statement of parsed.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const specifier = statement.moduleSpecifier.text;
    const bindings = statement.importClause?.namedBindings;
    assert.ok(bindings && ts.isNamedImports(bindings), `Unsupported test import in ${file}`);
    const exported = bindings.elements.map((binding) => {
      const name = (binding.propertyName ?? binding.name).text;
      return `export const ${name} = stub[${JSON.stringify(name)}] ?? (() => { throw new Error(${JSON.stringify(`Unexpected dependency: ${specifier}.${name}`)}); });`;
    }).join("\n");
    const stubCode = `const stub = globalThis[${JSON.stringify(key)}][${JSON.stringify(specifier)}] ?? {};\n${exported}`;
    const url = `data:text/javascript;base64,${Buffer.from(stubCode).toString("base64")}`;
    code = code.replace(JSON.stringify(specifier), JSON.stringify(url));
  }
  try {
    return await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  } finally {
    delete globals[key];
  }
}

function fixture(mode: "sandbox" | "production", bookingEnvironment: "sandbox" | "production" = "sandbox") {
  const sqlite = new DatabaseSync(":memory:");
  const directory = new URL("../drizzle/", import.meta.url);
  const migrations = readdirSync(directory).filter((name) => name.endsWith(".sql")).sort();
  // Target the environment migration, even after later unrelated additive migrations exist.
  const latest = migrations.find((name) => readFileSync(new URL(name, directory), "utf8").includes("ADD `square_environment`"))!;
  assert.ok(latest);
  for (const migration of migrations.filter((name) => name !== latest)) sqlite.exec(readFileSync(new URL(migration, directory), "utf8"));
  sqlite.exec(`INSERT INTO booking_requests
    (id, trip_slug, full_name, email, departure, room_preference, party_size,
     square_customer_id, square_deposit_order_id, square_deposit_invoice_id,
     confirmed_booking_total_cents, payment_preference, installment_autopay_status)
    VALUES (1, 'test-trip', 'Test Traveler', 'test@example.com', '2027-06-01', 'shared', 1,
     'test-customer', 'test-order', 'test-invoice', 287500, 'payment_plan', 'authorization_sending');`);
  const before = sqlite.prepare("SELECT * FROM booking_requests WHERE id = 1").get()!;
  sqlite.exec(readFileSync(new URL(latest, directory), "utf8"));
  sqlite.prepare("UPDATE booking_requests SET square_environment = ? WHERE id = 1").run(bookingEnvironment);
  sqlite.exec(`INSERT INTO payment_preference_invitations
    (id, booking_request_id, token_hash, expires_at) VALUES (1, 1, 'test-token-hash', '2099-01-01T00:00:00.000Z');
    INSERT INTO autopay_authorization_invitations
    (id, booking_request_id, token_hash, recipient_email, expires_at)
    VALUES (1, 1, 'test-token-hash', 'test@example.com', '2099-01-01T00:00:00.000Z');`);
  const db = drizzle(async (query, params, method) => {
    const statement = sqlite.prepare(query);
    if (method === "run") {
      statement.run(...params);
      return { rows: [] };
    }
    statement.setReturnArrays(true);
    return { rows: method === "get" ? statement.get(...params) as unknown as unknown[] : statement.all(...params) as unknown as unknown[][] };
  });
  const runtime = {
    SQUARE_ENV: mode,
    AUTOMATED_BOOKING_ENABLED: "false",
    SQUARE_WEBHOOK_SIGNATURE_KEY: "test-sandbox-signature",
    SQUARE_PRODUCTION_WEBHOOK_SIGNATURE_KEY: "test-production-signature",
    SQUARE_WEBHOOK_NOTIFICATION_URL: "https://example.com/api/square/webhook",
    SQUARE_PRODUCTION_WEBHOOK_NOTIFICATION_URL: "https://example.com/api/square/webhook?environment=production",
  };
  const unexpected = () => { throw new Error("A provider or state-changing dependency must not run for a blocked booking."); };
  const stubs: Stubs = {
    "@/lib/booking-meals": { bookingIncludesAllMeals: async () => false },
    "@/lib/residency-review": residency,
    "cloudflare:workers": { env: runtime },
    "drizzle-orm": {},
    "@/db": { getDb: () => db },
    "@/db/schema": schema,
    "@/lib/square-config": squareConfig,
    "@/lib/traveler-agreement": {
      isValidInvitationToken: () => true,
      hashInvitationToken: async () => "test-token-hash",
    },
    "@/lib/owner-auth": { requireOwner: async () => ({ email: "owner@example.com" }) },
    "@/lib/same-origin": { hasValidOrigin: () => true },
    "@/lib/square": {
      createSquareCustomer: unexpected,
      createSquareDepositOrder: unexpected,
      createSquareDepositInvoice: unexpected,
      getSquareInvoiceVersion: unexpected,
      getSquareOrderAmountCents: unexpected,
      publishSquareInvoice: unexpected,
      findAutopayCardAndSchedule: unexpected,
      setInvoiceAutopay: unexpected,
    },
    "@/lib/mailersend-transactional": {
      sendAutopayAuthorizationInvitationEmail: unexpected,
      sendAutopayStoppedEmail: unexpected,
      sendTravelInsuranceReferralEmail: unexpected,
    },
  };
  return { sqlite, db, runtime, before, stubs };
}

// Import the real SQL builders while substituting only Cloudflare/provider modules.
const sqlBuilders = await import("drizzle-orm");
function addSqlBuilders(stubs: Stubs) { stubs["drizzle-orm"] = sqlBuilders; return stubs; }
function rowSnapshot(sqlite: DatabaseSync) {
  return sqlite.prepare("SELECT * FROM booking_requests WHERE id = 1").get();
}
function request() { return new Request("https://example.com/api/test", { method: "POST", body: JSON.stringify({ stopSource: "owner_decision" }) }); }
const ownerContext = { params: Promise.resolve({ id: "1" }) };

test("the generated additive migration labels old records Sandbox without changing their stored data", () => {
  const { sqlite, before } = fixture("production");
  try {
    const after = rowSnapshot(sqlite)!;
    assert.equal(after.square_environment, "sandbox");
    const { square_environment: environment, ...unchanged } = after;
    assert.equal(environment, "sandbox");
    assert.deepEqual(unchanged, { ...before });
    sqlite.exec(`INSERT INTO booking_requests
      (trip_slug, full_name, email, departure, room_preference, party_size, square_environment)
      VALUES ('test-trip', 'Production Test', 'test@example.com', '2027-06-01', 'shared', 1, 'production');`);
    assert.equal(sqlite.prepare("SELECT square_environment FROM booking_requests WHERE id = 2").get()!.square_environment, "production");
  } finally { sqlite.close(); }
});

test("invoice creation refuses cross-environment stored IDs before contacting Square or changing the booking", async () => {
  for (const [active, stored] of [["production", "sandbox"], ["sandbox", "production"]] as const) {
    const { sqlite, stubs } = fixture(active, stored);
    try {
      const before = rowSnapshot(sqlite);
      const worker = await loadWorkerModule("lib/booking-invoice.ts", addSqlBuilders(stubs));
      const result = await worker.createBookingInvoice({ inquiryId: 1, acceptedBy: "Test Owner" } as never) as { ok: boolean; status: number; error: string };
      assert.equal(result.ok, false);
      assert.equal(result.status, 409);
      assert.match(result.error, /payment environment/u);
      assert.deepEqual(rowSnapshot(sqlite), before);
    } finally { sqlite.close(); }
  }
});

test("a matching Production booking still reaches the existing agreement lock", async () => {
  const { sqlite, stubs } = fixture("production", "production");
  try {
    stubs["@/lib/agreement-readiness"] = { getAgreementReadiness: async () => ({ readyForInvoice: false, message: "Every traveler must sign." }) };
    const worker = await loadWorkerModule("lib/booking-invoice.ts", addSqlBuilders(stubs));
    const result = await worker.createBookingInvoice({ inquiryId: 1, acceptedBy: "Test Owner" } as never) as { error: string; status: number };
    assert.equal(result.status, 409);
    assert.match(result.error, /Payment invoice is locked/u);
  } finally { sqlite.close(); }
});

test("an old payment-choice link is blocked even if it has no stored Square IDs", async () => {
  const { sqlite, stubs } = fixture("production");
  try {
    sqlite.exec("UPDATE booking_requests SET square_customer_id = NULL, square_deposit_order_id = NULL, square_deposit_invoice_id = NULL");
    const loader = await loadWorkerModule("lib/payment-preference-invitation.ts", addSqlBuilders(stubs));
    stubs["@/lib/payment-preference-invitation"] = loader;
    const route = await loadWorkerModule("app/api/payment-preferences/[token]/route.ts", stubs);
    const before = rowSnapshot(sqlite);
    const response = await route.POST(request() as never, { params: Promise.resolve({ token: "test-token" }) } as never) as Response;
    assert.equal(response.status, 409);
    assert.match((await response.json() as { error: string }).error, /Sandbox testing/u);
    assert.equal(sqlite.prepare("SELECT completed_at FROM payment_preference_invitations WHERE id = 1").get()!.completed_at, null);
    assert.deepEqual(rowSnapshot(sqlite), before);
  } finally { sqlite.close(); }
});

test("completed payment-choice links cannot expose an old invoice as a new Production payment", async () => {
  const { sqlite, stubs } = fixture("production");
  try {
    sqlite.exec("UPDATE payment_preference_invitations SET completed_at = '2026-10-01T00:00:00.000Z'");
    const worker = await loadWorkerModule("lib/payment-preference-invitation.ts", addSqlBuilders(stubs));
    const result = await worker.getPaymentPreferenceInvitation("test-token" as never) as { status: string };
    assert.equal(result.status, "environment_mismatch");
  } finally { sqlite.close(); }
});

test("old autopay links reject before fetching a card or recording consent", async () => {
  const { sqlite, stubs } = fixture("production");
  try {
    const loader = await loadWorkerModule("lib/autopay-authorization-invitation.ts", addSqlBuilders(stubs));
    stubs["@/lib/autopay-authorization-invitation"] = loader;
    const route = await loadWorkerModule("app/api/autopay-authorizations/[token]/route.ts", stubs);
    const before = rowSnapshot(sqlite);
    const response = await route.POST(request() as never, { params: Promise.resolve({ token: "test-token" }) } as never) as Response;
    assert.equal(response.status, 409);
    assert.equal(sqlite.prepare("SELECT completed_at FROM autopay_authorization_invitations WHERE id = 1").get()!.completed_at, null);
    assert.deepEqual(rowSnapshot(sqlite), before);
  } finally { sqlite.close(); }
});

test("recorded autopay recovery refuses a different environment without changing its evidence record", async () => {
  const { sqlite, stubs } = fixture("production");
  try {
    sqlite.exec(`INSERT INTO autopay_authorizations (
      id, booking_request_id, invitation_id, status, cardholder_name, cardholder_email,
      consented_at, consented_at_local, ip_hash, user_agent, agreement_version,
      authorization_version, authorization_text, square_customer_id, square_card_id,
      card_brand, card_last_4, square_invoice_id, schedule_snapshot, total_cents, final_due_date
    ) VALUES (
      1, 1, 1, 'saving', 'Test Traveler', 'test@example.com',
      '2026-10-01T00:00:00.000Z', 'Test timestamp', 'test-hash', 'test-agent', '1.0',
      'test-version', 'Test consent', 'test-customer', 'test-card',
      'VISA', '1111', 'test-invoice', '[]', 237500, '2027-03-01'
    )`);
    const before = rowSnapshot(sqlite);
    const authorizationBefore = sqlite.prepare("SELECT * FROM autopay_authorizations WHERE id = 1").get();
    const worker = await loadWorkerModule("lib/autopay-authorization-service.ts", addSqlBuilders(stubs));
    const result = await worker.activateRecordedAutopayAuthorization(1 as never) as { ok: boolean; status: string };
    assert.equal(result.ok, false);
    assert.equal(result.status, "environment_mismatch");
    assert.deepEqual(rowSnapshot(sqlite), before);
    assert.deepEqual(sqlite.prepare("SELECT * FROM autopay_authorizations WHERE id = 1").get(), authorizationBefore);
  } finally { sqlite.close(); }
});

for (const mode of ["sandbox", "production"] as const) {
  for (const scenario of ["unpaid_requests", "empty_requests", "empty_recovery"] as const) {
    test(`${mode} autopay ${scenario} never updates the paid deposit`, async () => {
      const { sqlite, stubs } = fixture(mode, mode);
      try {
        const schedule = [
          { uid: "unpaid-installment", dueDate: "2027-02-01", amountCents: 100000 },
          { uid: "unpaid-balance", dueDate: "2027-03-01", amountCents: 137500 },
        ];
        sqlite.exec(`INSERT INTO autopay_authorizations (
          id, booking_request_id, invitation_id, status, cardholder_name, cardholder_email,
          consented_at, consented_at_local, ip_hash, user_agent, agreement_version,
          authorization_version, authorization_text, square_customer_id, square_card_id,
          card_brand, card_last_4, square_invoice_id, schedule_snapshot, total_cents,
          final_due_date, confirmation_email_sent_at
        ) VALUES (
          1, 1, 1, 'saving', 'Test Traveler', 'test@example.com',
          '2026-10-01T00:00:00.000Z', 'Test timestamp', 'test-hash', 'test-agent', '1.0',
          'test-version', 'Test consent', 'test-customer', 'test-card',
          'VISA', '1111', 'test-invoice', '[]', 237500,
          '2027-03-01', '2026-10-01T00:00:00.000Z'
        )`);
        sqlite.prepare("UPDATE autopay_authorizations SET schedule_snapshot = ? WHERE id = 1")
          .run(JSON.stringify(schedule));
        const updates: { requestUids: string[] }[] = [];
        stubs["@/lib/square"] = {
          autopayScheduleFingerprint,
          findAutopayCardAndSchedule: async () => ({
            status: "ready", cardId: "test-card", cardBrand: "VISA", cardLast4: "1111",
            invoiceVersion: 2, invoiceStatus: "PARTIALLY_PAID",
            requestUids: ["paid-deposit", ...schedule.map((request) => request.uid)],
            requests: scenario === "unpaid_requests" ? schedule : [],
            autopayAlreadyEnabled: scenario === "empty_recovery",
          }),
          setInvoiceAutopay: async (input: { requestUids: string[] }) => {
            updates.push(input);
            return { version: 3, status: "PARTIALLY_PAID" };
          },
        };
        stubs["@/lib/owner-notification"] = { sendOwnerAutopayAuthorizationNotification: async () => {} };
        const worker = await loadWorkerModule("lib/autopay-authorization-service.ts", addSqlBuilders(stubs));
        const result = await worker.activateRecordedAutopayAuthorization(1 as never) as { ok: boolean; status: string };
        const booking = rowSnapshot(sqlite)!;
        const authorization = sqlite.prepare("SELECT status FROM autopay_authorizations WHERE id = 1").get()!;
        if (scenario === "unpaid_requests") {
          assert.equal(result.ok, true);
          assert.equal(result.status, "active");
          assert.equal(updates.length, 1);
          assert.deepEqual(updates[0].requestUids, ["unpaid-installment", "unpaid-balance"]);
          assert.equal(authorization.status, "active");
          assert.equal(booking.installment_autopay_authorized, 1);
        } else {
          assert.equal(result.ok, false);
          assert.equal(result.status, "square_failed");
          assert.equal(updates.length, 0);
          assert.equal(authorization.status, "square_failed");
          assert.equal(booking.installment_autopay_authorized, 0);
          assert.equal(booking.installment_autopay_status, "square_failed");
          const event = sqlite.prepare("SELECT detail FROM autopay_events WHERE event_type = 'enable_failed'").get()!;
          assert.deepEqual(JSON.parse(String(event.detail)), { code: "square_update_failed" });
        }
      } finally { sqlite.close(); }
    });
  }
}

for (const file of ["autopay-retry", "autopay-stop", "payment-preference-invitation"]) {
  test(`owner ${file} rejects the wrong environment without changing state`, async () => {
    const { sqlite, stubs } = fixture("production");
    try {
      const worker = await loadWorkerModule(`app/api/admin/inquiries/[id]/${file}/route.ts`, addSqlBuilders(stubs));
      const before = rowSnapshot(sqlite);
      const body = file === "payment-preference-invitation"
        ? { bookingTotalDollars: 2875, perTravelerPriceCents: 287500, privateRoomCount: 0 }
        : { stopSource: "owner_decision" };
      stubs["@/lib/trip-pricing"] = { isPublishedPerTravelerPriceCents: () => true };
      // Load again with the price-validator dependency available for the invitation route.
      const route = file === "payment-preference-invitation"
        ? await loadWorkerModule(`app/api/admin/inquiries/[id]/${file}/route.ts`, stubs)
        : worker;
      const response = await route.POST(new Request("https://example.com/api/test", { method: "POST", body: JSON.stringify(body) }) as never, ownerContext as never) as Response;
      assert.equal(response.status, 409);
      assert.deepEqual(rowSnapshot(sqlite), before);
    } finally { sqlite.close(); }
  });
}

test("disabled automation prevents continuations from querying or sending agreements/payment links", async () => {
  const stubs: Stubs = {
    "@/lib/booking-meals": { bookingIncludesAllMeals: async () => false },
    "@/lib/residency-review": residency,
    "cloudflare:workers": { env: { AUTOMATED_BOOKING_ENABLED: "false", SQUARE_ENV: "sandbox" } },
    "drizzle-orm": sqlBuilders,
  };
  const worker = await loadWorkerModule("lib/booking-automation.ts", stubs);
  assert.equal(await worker.startAutomatedReadyToBookFlow({ inquiryId: 1, requestUrl: "https://example.com" } as never), "not_requested");
  await worker.continueAutomatedBookingAfterTravelerList({ inquiryId: 1, requestUrl: "https://example.com" } as never);
  await worker.continueAutomatedBookingAfterAgreement({ inquiryId: 1, requestUrl: "https://example.com" } as never);
});

test("traveler-list continuation only prices, accepts and emails the traveler_list_sent inquiry", async () => {
  for (const status of [
    "not_requested", "paused", "blocked", "error", "agreements_sent",
    "payment_choice_sending", "payment_choice_sent", "invoice_created", "traveler_list_sent",
  ]) {
    const { sqlite, stubs, runtime } = fixture("production", "production");
    try {
      runtime.AUTOMATED_BOOKING_ENABLED = "true";
      sqlite.prepare(`UPDATE booking_requests SET booking_intent = 'ready_to_book',
        automated_booking_status = ?, square_deposit_invoice_id = NULL WHERE id = 1`).run(status);
      sqlite.exec(`INSERT INTO travelers (id, booking_request_id, first_name, last_name, email)
        VALUES (1, 1, 'Test', 'Traveler', 'test@example.com')`);
      const before = rowSnapshot(sqlite);
      const travelerBefore = sqlite.prepare("SELECT * FROM travelers WHERE id = 1").get();
      const emails: unknown[] = [];
      stubs["@/lib/trip-pricing"] = { automaticTravelerPriceCents: () => 287500 };
      stubs["@/lib/traveler-agreement"] = agreements;
      stubs["@/lib/mailersend-transactional"].sendAgreementInvitationEmail = async (input: unknown) => {
        emails.push(input);
        return { sentAt: new Date().toISOString(), messageId: "test-message" };
      };
      const worker = await loadWorkerModule("lib/booking-automation.ts", addSqlBuilders(stubs));
      await worker.continueAutomatedBookingAfterTravelerList({ inquiryId: 1, requestUrl: "https://example.com" } as never);
      const after = rowSnapshot(sqlite)!;
      const travelerAfter = sqlite.prepare("SELECT * FROM travelers WHERE id = 1").get()!;
      const invitations = sqlite.prepare("SELECT * FROM agreement_invitations").all();
      if (status === "traveler_list_sent") {
        assert.equal(travelerAfter.confirmed_trip_price_cents, 287500);
        assert.equal(travelerAfter.confirmed_occupancy, "shared");
        assert.ok(after.company_accepted_at);
        assert.equal(after.company_accepted_by, "Cookie Paradise Travel Company automated booking flow");
        assert.equal(after.automated_booking_status, "agreements_sent");
        assert.equal(emails.length, 1);
        assert.equal(invitations.length, 1);
        assert.ok(invitations[0].invitation_email_sent_at);
        assert.ok(String(invitations[0].agreement_document_json).includes("+1 (812) 900-4334"));
        assert.ok(!String(invitations[0].agreement_document_json).includes("508-9675"));
      } else {
        assert.deepEqual(after, before, status);
        assert.deepEqual(travelerAfter, travelerBefore, status);
        assert.equal(emails.length, 0, status);
        assert.equal(invitations.length, 0, status);
      }
    } finally { sqlite.close(); }
  }
});

test("a phone change never reissues a signed agreement in either invitation flow", async () => {
  const { sqlite, stubs, runtime } = fixture("production", "production");
  try {
    runtime.AUTOMATED_BOOKING_ENABLED = "true";
    sqlite.exec(`UPDATE booking_requests SET booking_intent = 'ready_to_book',
      automated_booking_status = 'traveler_list_sent', square_deposit_invoice_id = NULL WHERE id = 1;
      INSERT INTO travelers (id, booking_request_id, first_name, last_name, email, confirmed_trip_price_cents, confirmed_occupancy)
      VALUES (1, 1, 'Test', 'Traveler', 'test@example.com', 287500, 'shared');`);
    const template = agreements.buildPersonalizedTravelerAgreement({
      travelerName: "Test Traveler", departure: "2027-06-01", occupancy: "Shared double/twin room", tripPriceCents: 287500,
    });
    const saved = agreements.canonicalizeAgreement(template).replaceAll("+1 (812) 900-4334", "+1 (812) 508-9675");
    const oldHash = await agreements.hashAgreementDocument(agreements.parseAgreementDocument(saved)!);
    sqlite.prepare(`INSERT INTO agreement_invitations (id, traveler_id, token_hash, agreement_version, agreement_document_hash,
      agreement_document_json, expires_at, accepted_at) VALUES (1, 1, 'prior-invite', '1.4', ?, ?, '2026-12-21', '2026-12-20')`)
      .run(oldHash, saved);
    sqlite.prepare(`INSERT INTO agreement_acceptances (invitation_id, traveler_id, agreement_version, agreement_document_hash,
      signer_type, signer_legal_name, traveler_initials, electronic_signature_consent, agreement_consent, deposit_acknowledged,
      cancellation_acknowledged, insurance_selection, ip_hash, user_agent, accepted_at, agreement_snapshot, acceptance_record_hash)
      VALUES (1, 1, '1.4', ?, 'traveler', 'Test Traveler', 'TT', 1, 1, 1, 1, 'declined', 'ip', 'test', '2026-12-20', ?, 'record')`)
      .run(oldHash, saved);
    const records = () => ["agreement_acceptances", "agreement_invitations"].map(table => sqlite.prepare(`SELECT * FROM ${table}`).all());
    const before = records();
    let sends = 0;
    stubs["@/lib/traveler-agreement"] = agreements;
    stubs["@/lib/trip-pricing"] = { automaticTravelerPriceCents: () => 287500 };
    stubs["@/lib/mailersend-transactional"].sendAgreementInvitationEmail = async () => { sends++; };
    const worker = await loadWorkerModule("lib/booking-automation.ts", addSqlBuilders(stubs));
    await worker.continueAutomatedBookingAfterTravelerList({ inquiryId: 1, requestUrl: "https://example.com" } as never);
    assert.equal(rowSnapshot(sqlite)!.automated_booking_status, "agreements_sent");
    const manual = await loadWorkerModule("app/api/admin/inquiries/[id]/travelers/[travelerId]/agreement-invitation/route.ts", stubs);
    const response = await manual.POST(new Request("https://example.com", { method: "POST" }) as never,
      { params: Promise.resolve({ id: "1", travelerId: "1" }) } as never) as Response;
    assert.equal(response.status, 409);
    assert.match(await response.text(), /already accepted/);
    assert.equal(sends, 0);
    assert.deepEqual(records(), before);
  } finally { sqlite.close(); }
});

test("enabled Production automation cannot advance an existing Sandbox booking", async () => {
  const { sqlite, stubs, runtime } = fixture("production");
  try {
    runtime.AUTOMATED_BOOKING_ENABLED = "true";
    sqlite.exec("UPDATE booking_requests SET booking_intent = 'ready_to_book', automated_booking_status = 'agreements_sent'");
    const before = rowSnapshot(sqlite);
    const worker = await loadWorkerModule("lib/booking-automation.ts", addSqlBuilders(stubs));
    assert.equal(await worker.startAutomatedReadyToBookFlow({ inquiryId: 1, requestUrl: "https://example.com" } as never), "not_requested");
    await worker.continueAutomatedBookingAfterTravelerList({ inquiryId: 1, requestUrl: "https://example.com" } as never);
    await worker.continueAutomatedBookingAfterAgreement({ inquiryId: 1, requestUrl: "https://example.com" } as never);
    assert.deepEqual(rowSnapshot(sqlite), before);
  } finally { sqlite.close(); }
});

async function signedWebhook(runtime: Record<string, string>, environment: "sandbox" | "production", body: string) {
  const url = environment === "production" ? runtime.SQUARE_PRODUCTION_WEBHOOK_NOTIFICATION_URL : runtime.SQUARE_WEBHOOK_NOTIFICATION_URL;
  const keyText = environment === "production" ? runtime.SQUARE_PRODUCTION_WEBHOOK_SIGNATURE_KEY : runtime.SQUARE_WEBHOOK_SIGNATURE_KEY;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(keyText), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(url + body));
  return new Request(url, { method: "POST", headers: { "x-square-hmacsha256-signature": Buffer.from(signature).toString("base64") }, body });
}

test("a signed inactive-environment webhook is acknowledged without database writes or provider calls", async () => {
  const { sqlite, stubs, runtime } = fixture("sandbox");
  try {
    const worker = await loadWorkerModule("app/api/square/webhook/route.ts", addSqlBuilders(stubs));
    const before = rowSnapshot(sqlite);
    const body = JSON.stringify({ type: "invoice.payment_made", data: { object: { invoice: { id: "test-invoice", status: "PAID", version: 2 } } } });
    const response = await worker.POST(await signedWebhook(runtime, "production", body) as never) as Response;
    assert.equal(response.status, 200);
    assert.equal((await response.json() as { reason: string }).reason, "inactive_environment");
    assert.deepEqual(rowSnapshot(sqlite), before);
  } finally { sqlite.close(); }
});

test("an active Production webhook cannot update a Sandbox row even when the invoice ID matches", async () => {
  const { sqlite, stubs, runtime } = fixture("production");
  try {
    const worker = await loadWorkerModule("app/api/square/webhook/route.ts", addSqlBuilders(stubs));
    const before = rowSnapshot(sqlite);
    const body = JSON.stringify({ type: "invoice.payment_made", data: { object: { invoice: { id: "test-invoice", status: "PAID", version: 2 } } } });
    const response = await worker.POST(await signedWebhook(runtime, "production", body) as never) as Response;
    assert.equal(response.status, 200);
    assert.equal((await response.json() as { updated: boolean }).updated, false);
    assert.deepEqual(rowSnapshot(sqlite), before);
  } finally { sqlite.close(); }
});

test("matching webhook events update the right booking and preserve the version guard", async () => {
  for (const environment of ["sandbox", "production"] as const) {
    const { sqlite, stubs, runtime } = fixture(environment, environment);
    try {
      const worker = await loadWorkerModule("app/api/square/webhook/route.ts", addSqlBuilders(stubs));
      for (const [version, status, updated] of [[2, "PAID", true], [1, "UNPAID", false], [2, "UNPAID", false]] as const) {
        const body = JSON.stringify({ type: "invoice.updated", data: { object: { invoice: { id: "test-invoice", status, version } } } });
        const response = await worker.POST(await signedWebhook(runtime, environment, body) as never) as Response;
        assert.equal(response.status, 200);
        assert.equal((await response.json() as { updated: boolean }).updated, updated);
      }
      assert.equal(rowSnapshot(sqlite)!.square_deposit_invoice_status, "paid");
      assert.equal(rowSnapshot(sqlite)!.square_deposit_invoice_version, 2);
    } finally { sqlite.close(); }
  }
});

test("webhook signature and malformed JSON rejection remain 403 and 400", async () => {
  const { sqlite, stubs, runtime } = fixture("sandbox");
  try {
    const worker = await loadWorkerModule("app/api/square/webhook/route.ts", addSqlBuilders(stubs));
    const unsigned = await worker.POST(new Request(runtime.SQUARE_WEBHOOK_NOTIFICATION_URL, { method: "POST", body: "{}" }) as never) as Response;
    assert.equal(unsigned.status, 403);
    const malformed = await worker.POST(await signedWebhook(runtime, "sandbox", "{") as never) as Response;
    assert.equal(malformed.status, 400);
  } finally { sqlite.close(); }
});

test("payment links enforce the standard plan even if an old client submits full payment", async () => {
  for (const fullPaymentRequired of [false, true]) {
    const { sqlite, stubs } = fixture("production", "production");
    try {
      sqlite.exec("UPDATE booking_requests SET square_deposit_invoice_id = NULL, payment_preference = NULL WHERE id = 1");
      let invoicesCreated = 0;
      stubs["@/lib/payment-preference-invitation"] = { getPaymentPreferenceInvitation: async () => ({
        status: "ready", invitationId: 1, bookingRequestId: 1, primaryContactName: "Test Traveler",
        departure: "2027-06-01", partySize: 1, bookingTotalCents: 287500, fullPaymentRequired,
        createdBy: "owner@example.com",
      }) };
      stubs["@/lib/agreement-readiness"] = { getAgreementReadiness: async (_id: number, _count: number, options: { requireCurrentAgreement: boolean }) => {
        assert.equal(options.requireCurrentAgreement, true);
        return { readyForInvoice: true };
      } };
      stubs["@/lib/booking-invoice"] = { createBookingInvoice: async () => {
        invoicesCreated++;
        return { ok: true, publicUrl: "https://square.example.test/invoice", status: "unpaid" };
      } };
      stubs["@/lib/owner-notification"] = { sendOwnerPaymentPreferenceNotification: async () => "sent" };
      stubs["@/lib/booking-automation"] = { markAutomatedInvoiceCreated: async () => {} };
      const worker = await loadWorkerModule("app/api/payment-preferences/[token]/route.ts", addSqlBuilders(stubs));
      const result = await worker.POST(new Request("https://example.com/api/payment-preferences/token", { method: "POST", body: JSON.stringify({ paymentPreference: fullPaymentRequired ? "payment_plan" : "full" }) }) as never, { params: Promise.resolve({ token: "test-token" }) } as never) as Response;
      assert.equal(result.status, 201);
      assert.equal(invoicesCreated, 1);
      const row = rowSnapshot(sqlite)!;
      assert.equal(row.payment_preference, fullPaymentRequired ? "full" : "payment_plan");
      assert.equal(row.installment_autopay_authorized, 0, "Default installments must not authorize card charges.");
    } finally { sqlite.close(); }
  }
});

test("a revised agreement is required for new invoices while legacy signed invoices retain readiness", async () => {
  const { sqlite, stubs } = fixture("production", "production");
  try {
    sqlite.exec(`INSERT INTO travelers (id, booking_request_id, first_name, last_name, email) VALUES (1, 1, 'Test', 'Traveler', 'test@example.com');
      INSERT INTO agreement_invitations (id, traveler_id, token_hash, agreement_version, agreement_document_hash, expires_at) VALUES (1, 1, 'agreement-token', '1.0', 'signed-hash', '2026-10-30');
      INSERT INTO agreement_acceptances (invitation_id, traveler_id, agreement_version, agreement_document_hash, signer_type, signer_legal_name, traveler_initials, electronic_signature_consent, agreement_consent, deposit_acknowledged, cancellation_acknowledged, insurance_selection, ip_hash, user_agent, accepted_at) VALUES (1, 1, '1.0', 'signed-hash', 'traveler', 'Test Traveler', 'TT', 1, 1, 1, 1, 'declined', 'ip-hash', 'test', '2026-10-20');`);
    stubs["@/lib/traveler-agreement"] = { currentTravelerAgreement: { version: "1.1" } };
    const worker = await loadWorkerModule("lib/agreement-readiness.ts", addSqlBuilders(stubs));
    const existing = await worker.getAgreementReadiness(1 as never, 1 as never) as { readyForInvoice: boolean };
    assert.equal(existing.readyForInvoice, true);
    const newInvoice = await worker.getAgreementReadiness(1 as never, 1 as never, { requireCurrentAgreement: true } as never) as { readyForInvoice: boolean };
    assert.equal(newInvoice.readyForInvoice, false);
    sqlite.exec("UPDATE booking_requests SET square_deposit_invoice_id = NULL WHERE id = 1");
    const unbilled = await worker.getAgreementReadiness(1 as never, 1 as never) as { readyForInvoice: boolean };
    assert.equal(unbilled.readyForInvoice, false);
    sqlite.exec("UPDATE agreement_invitations SET agreement_version = '1.1' WHERE id = 1; UPDATE agreement_acceptances SET agreement_version = '1.1' WHERE traveler_id = 1");
    const revised = await worker.getAgreementReadiness(1 as never, 1 as never, { requireCurrentAgreement: true } as never) as { readyForInvoice: boolean };
    assert.equal(revised.readyForInvoice, true);
  } finally { sqlite.close(); }
});
