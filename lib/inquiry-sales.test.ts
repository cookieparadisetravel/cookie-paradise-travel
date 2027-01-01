import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { databaseFixture,loadModule } from "../test-support/lead-fixture.ts";
import { loadSalesModules } from "../test-support/sales-fixture.ts";
import * as requestHelpers from "./lead-request.ts";
import * as noteHelpers from "./inquiry-notes.ts";
import { nextSalesAction,salesFunnel,indianaDate } from "./inquiry-sales-types.ts";

async function fixture() {
  const f=databaseFixture();
  const runtime:Record<string,unknown>={DB:f.db,SQUARE_ENV:"production",MAILERSEND_API_TOKEN:"test",MAILERSEND_FROM_EMAIL:"owner@example.test",GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON:"test",CONSULTATION_CALENDAR_ID:"calendar"};
  const guideStorage=await loadModule<typeof import("./trip-guide-storage")>("lib/trip-guide-storage.ts",{"cloudflare:workers":{env:runtime}});
  const history=await loadModule<typeof import("./followup-history")>("lib/followup-history.ts",{"cloudflare:workers":{env:runtime},"./trip-guide-storage":guideStorage});
  const emails:Record<string,unknown>[]=[];
  let failDelivery=false;
  const modules=await loadSalesModules(runtime,history,async input=>{emails.push(input);if(failDelivery) throw new Error("Uncertain delivery");return{sentAt:new Date().toISOString(),messageId:"test-email"};});
  function guide(email="traveler@example.test",created="2026-11-01T12:00:00Z") {
    const id=crypto.randomUUID();
    f.sqlite.prepare(`INSERT INTO trip_guide_leads (id,first_name,email,phone,city,travel_timing,referral_code,source,contact_consented_at,stop_token,created_at)
      VALUES (?,'Alex Traveler',?,'5551234','Not provided','june_2027','columbus-uppercuts','website',?,?,?)`).run(id,email,created,crypto.randomUUID(),created);
    return id;
  }
  function booking(email="traveler@example.test",created="2026-11-02T12:00:00Z") {
    return Number(f.sqlite.prepare(`INSERT INTO booking_requests (trip_slug,full_name,email,phone,departure,room_preference,party_size,booking_intent,contact_consent,square_environment,created_at)
      VALUES ('vietnam-southern-charms-central-heritage','Alex Traveler',?,'5551234','2027-06-01','shared',1,'needs_information',1,'production',?) RETURNING id`).get(email,created)!.id);
  }
  async function invite(salesId:string) {
    const sale=await modules.sales.getSalesProcess(salesId);assert.ok(sale);
    await modules.invitations.sendSalesBookingInvitation(sale,crypto.randomUUID());
    const token=String(emails.at(-1)!.text).match(/\/start-booking\/([a-f0-9]{64})/)![1];
    const context=await modules.invitations.getSalesBookingInvitation(token);assert.ok(context);
    return {token,context};
  }
  return {...f,...modules,runtime,history,guideStorage,emails,guide,booking,invite,failDelivery:()=>{failDelivery=true;}};
}
const input={firstName:"Alex",lastName:"Traveler",fullName:"Alex Traveler",email:"traveler@example.test",phone:"5551234",departure:"2027-06-01",room:"shared",partySize:1,notes:"Room questions",marketingConsent:false,sellerOfTravelStateResident:false,residenceState:"",bookingPaused:false};

test("source attribution edits retain captured origin and appear in conversion reporting",async()=>{
  const f=await fixture(),id=f.guide();
  const sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  await f.sales.saveLeadSource(sale,"Trung","owner@example.test");
  const updated=await f.sales.getSalesProcess(sale.id);assert.ok(updated);
  assert.equal(updated.leadSource,"Trung");assert.equal(updated.source,"website");
  assert.equal(updated.stage,sale.stage);assert.equal(updated.nextAction,sale.nextAction);
  assert.equal(f.sqlite.prepare("SELECT source FROM trip_guide_leads WHERE id=?").get(id)!.source,"website");
  assert.equal(salesFunnel([updated]).sources[0].source,"Trung");
  const history=f.sqlite.prepare("SELECT details_json FROM inquiry_followup_history WHERE event='lead_source_updated'").get()!;
  assert.deepEqual(JSON.parse(String(history.details_json)),{from:null,to:"Trung",updatedBy:"owner@example.test"});
  await f.sales.saveLeadSource(updated,"Facebook","owner@example.test");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM inquiry_lead_sources").get()!.n,1);
  assert.equal((await f.sales.getSalesProcess(sale.id))!.leadSource,"Facebook");
});

test("guide interest is a real sales process with shared stages, follow-up and private dated notes",async()=>{
  const f=await fixture(),id=f.guide();
  let sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  assert.equal(sale.stage,"new");assert.equal(sale.bookingId,null);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,0);
  assert.equal(nextSalesAction(sale,"2026-11-02")!.label,"Contact customer and invite them to a free call");
  const note={id:crypto.randomUUID(),body:"Concerned about flights; discuss after our call."};
  await f.sales.saveSalesNote(sale,note,"owner@example.test");await f.sales.saveSalesNote(sale,note,"owner@example.test");
  await assert.rejects(f.sales.saveSalesNote(sale,{...note,body:"Changed"},"owner@example.test"));
  await f.sales.setSalesStage(sale,"considering");
  await f.sales.saveSalesFollowUp(sale,"Discuss flight options","2026-11-04");
  sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  assert.equal(sale.stage,"considering");assert.equal(nextSalesAction(sale,"2026-11-04")!.due,true);
  assert.equal((await f.sales.loadSalesNotes(sale)).length,1);
  await f.sales.markSalesConsultation(sale,"2026-11-05T15:00:00Z");
  sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  assert.equal(sale.stage,"considering");assert.equal(sale.consultationStartsAt,"2026-11-05T15:00:00Z");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM consultation_bookings").get()!.n,1);
  await f.sales.completeSalesConsultation(sale);
  assert.ok((await f.sales.getSalesForGuide(id))!.consultationCompletedAt);
  await assert.rejects(f.sales.setSalesStage(sale,"reserved"));
});

test("a secure booking handoff converts the same inquiry, preserves notes/referral and creates only one booking under concurrent submits",async()=>{
  const f=await fixture(),guideId=f.guide();const sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
  await f.sales.saveSalesNote(sale,{id:crypto.randomUUID(),body:"Prefers twin beds"},"owner@example.test");
  await f.sales.saveSalesFollowUp(sale,"Answer room questions","2026-11-03");
  const {token,context}=await f.invite(sale.id);
  assert.ok(!String(f.sqlite.prepare("SELECT token_hash FROM inquiry_booking_invitations").get()!.token_hash).includes(token));
  const completed=await Promise.all([f.invitations.completeSalesBookingInvitation(context,input),f.invitations.completeSalesBookingInvitation(context,{...input,firstName:"Second",lastName:"Submission",fullName:"Second Submission",room:"private"})]);
  assert.equal(completed.filter(result=>result.started).length,1);assert.equal(completed[0].bookingId,completed[1].bookingId);
  const expectedName=completed[0].started ? "Alex Traveler" : "Second Submission";
  assert.equal(f.sqlite.prepare("SELECT full_name FROM booking_requests").get()!.full_name,expectedName);
  assert.equal(f.sqlite.prepare("SELECT first_name||' '||last_name AS name FROM travelers").get()!.name,expectedName);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,1);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM travelers").get()!.n,1);
  assert.equal(f.sqlite.prepare("SELECT referral_code FROM booking_requests").get()!.referral_code,"columbus-uppercuts");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM agreement_invitations").get()!.n,0);
  const converted=await f.sales.getSalesForBooking(completed[0].bookingId);assert.ok(converted);
  assert.equal(converted.id,sale.id);assert.equal(converted.stage,"booking_in_progress");assert.equal(converted.followUpDate,null);
  assert.equal((await f.sales.loadSalesNotes(converted))[0].body,"Prefers twin beds");
  const repeated=await f.invitations.getSalesBookingInvitation(token);assert.ok(repeated);
  assert.equal((await f.invitations.completeSalesBookingInvitation(repeated,input)).started,false);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM inquiry_followup_history WHERE event='booking_started'").get()!.n,1);
  assert.deepEqual(f.sqlite.prepare("PRAGMA foreign_key_check").all(),[]);
});

test("an information inquiry upgrades in place without replacing its existing traveler or notes",async()=>{
  const f=await fixture(),id=f.booking();
  f.sqlite.prepare("INSERT INTO travelers (booking_request_id,first_name,last_name,email) VALUES (?,'Alex','Traveler','traveler@example.test')").run(id);
  f.sqlite.prepare("INSERT INTO inquiry_owner_notes (id,booking_request_id,body,created_by,created_at) VALUES (?,?,?,'owner@example.test','2026-11-02T12:00:00Z')").run(crypto.randomUUID(),id,"Original booking discussion");
  const sale=await f.sales.getSalesForBooking(id);assert.ok(sale);const {context}=await f.invite(sale.id);
  const converted=await f.invitations.completeSalesBookingInvitation(context,{...input,phone:"5557890"});
  assert.equal(converted.bookingId,id);assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,1);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM travelers").get()!.n,1);
  assert.equal(f.sqlite.prepare("SELECT id FROM travelers").get()!.id,1);
  assert.equal(f.sqlite.prepare("SELECT booking_intent FROM booking_requests").get()!.booking_intent,"ready_to_book");
  assert.equal((await f.sales.loadSalesNotes((await f.sales.getSalesForBooking(id))!))[0].body,"Original booking discussion");
});

test("booking invitations honor expiry, replacement, closed requests, email binding and document locks",async()=>{
  for (const stop of ["expired","replaced","closed","wrong_email"]) {
    const f=await fixture(),guide=f.guide(),sale=await f.sales.getSalesForGuide(guide);assert.ok(sale);
    const {context,token}=await f.invite(sale.id);
    if(stop==="expired") f.sqlite.exec("UPDATE inquiry_booking_invitations SET expires_at='2026-01-01T00:00:00Z'");
    if(stop==="replaced") await f.invite(sale.id);
    if(stop==="closed") await f.sales.setSalesStage(sale,"closed");
    if(stop!=="wrong_email") assert.equal(await f.invitations.getSalesBookingInvitation(token),null,stop);
    await assert.rejects(f.invitations.completeSalesBookingInvitation(context,stop==="wrong_email" ? {...input,email:"other@example.test"}:input));
    assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,0,stop);
  }
  for (const lock of ["company_accepted_at='2026-11-01'","square_deposit_invoice_id='existing'"]) {
    const f=await fixture(),id=f.booking(),sale=await f.sales.getSalesForBooking(id);assert.ok(sale);
    const {context}=await f.invite(sale.id);
    f.sqlite.exec(`UPDATE booking_requests SET ${lock}`);
    await assert.rejects(f.invitations.completeSalesBookingInvitation(context,input));
    assert.equal(f.sqlite.prepare("SELECT booking_intent FROM booking_requests").get()!.booking_intent,"needs_information");
    await assert.rejects(f.invitations.sendSalesBookingInvitation((await f.sales.getSalesForBooking(id))!,crypto.randomUUID()));
  }
});

test("invitation delivery is claimed once and an uncertain response is not resent by a retry",async()=>{
  const f=await fixture(),id=f.guide(),sale=await f.sales.getSalesForGuide(id);assert.ok(sale);f.failDelivery();
  const submission=crypto.randomUUID();
  assert.equal((await f.invitations.sendSalesBookingInvitation(sale,submission)).emailStatus,"failed");
  await f.invitations.sendSalesBookingInvitation(sale,submission);assert.equal(f.emails.length,1);
  f.runtime.SQUARE_ENV="sandbox";await assert.rejects(f.invitations.sendSalesBookingInvitation(sale,crypto.randomUUID()));
});

test("fresh interest after closing a converted inquiry creates a new cycle and preserves the old booking and customer notes",async()=>{
  const f=await fixture(),id=f.guide();const sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  await f.sales.saveSalesNote(sale,{id:crypto.randomUUID(),body:"First conversation"},"owner@example.test");
  const {context}=await f.invite(sale.id);const first=await f.invitations.completeSalesBookingInvitation(context,input);
  await f.sales.setSalesStage((await f.sales.getSalesForBooking(first.bookingId))!,"closed");
  f.sqlite.prepare(`INSERT INTO inquiry_followup_history (id,guide_lead_id,cycle_id,event,status,created_at,details_json)
    VALUES (?,?,'website:renewed','reopened','new','2026-12-01T12:00:00Z','{}')`).run(crypto.randomUUID(),id);
  f.sqlite.prepare("UPDATE trip_guide_leads SET status='new' WHERE id=?").run(id);
  const renewed=await f.sales.getSalesForGuide(id);assert.ok(renewed);
  assert.notEqual(renewed.id,sale.id);assert.equal(renewed.bookingId,null);assert.equal(renewed.stage,"new");
  assert.equal((await f.sales.loadSalesNotes(renewed))[0].body,"First conversation");
  assert.equal(f.sqlite.prepare("SELECT status FROM booking_requests WHERE id=?").get(first.bookingId)!.status,"closed");
  const records=await f.sales.loadSalesProcesses();assert.equal(records.filter(row=>row.guideId===id && row.stage==="new").length,1);
  assert.equal(records.filter(row=>nextSalesAction(row,"2026-12-02")).length,1);
});

test("normal website booking attaches to unconverted interest without merging other bookings",async()=>{
  const f=await fixture(),id=f.guide();const sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  const booked=f.booking();await f.sales.connectNewBookingToSales(booked);
  assert.equal((await f.sales.getSalesForBooking(booked))!.id,sale.id);
  const second=f.booking();await f.sales.connectNewBookingToSales(second);
  assert.notEqual((await f.sales.getSalesForBooking(second))!.id,sale.id);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,2);
});

test("sales seed writes zero rows on a repeat run and links a later matching lead once",async()=>{
  const f=await fixture();
  const bookingId=f.booking("  TRAVELER@example.test  ");
  const seed=f.salesStorage.ensureInquirySalesStorage;
  const totalChanges=()=>f.sqlite.prepare("SELECT total_changes() AS n").get()!.n;
  const sale=()=>f.sqlite.prepare("SELECT id,guide_lead_id FROM inquiry_sales WHERE booking_request_id=?").get(bookingId);

  await seed();
  const original=sale();
  assert.ok(original);
  assert.equal(original.guide_lead_id,null);

  const beforeRepeat=totalChanges();
  await seed();
  assert.equal(totalChanges(),beforeRepeat,"an unmatched booking must not cause a write");

  const guideId=f.guide();
  await seed();
  assert.equal(sale()?.id,original.id);
  assert.equal(sale()?.guide_lead_id,guideId);
  assert.equal(f.sqlite.prepare("SELECT count(*) AS n FROM inquiry_sales").get()!.n,1);

  const afterLink=totalChanges();
  await seed();
  assert.equal(totalChanges(),afterLink,"an existing link must not cause a write");
});

test("a spoofed public booking cannot claim an inquiry or invalidate its open booking invitation",async()=>{
  for (const intent of ["ready_to_book","needs_information"]) {
    const f=await fixture(),guideId=f.guide();const sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
    const {token}=await f.invite(sale.id);
    const attacker=Number(f.sqlite.prepare(`INSERT INTO booking_requests (trip_slug,full_name,email,phone,departure,room_preference,party_size,booking_intent,contact_consent,square_environment,created_at)
      VALUES ('vietnam-southern-charms-central-heritage','Mallory Attacker','traveler@example.test','5559999','2027-06-01','private',4,?,1,'production','2026-11-03T12:00:00Z') RETURNING id`).get(intent)!.id);
    await f.sales.connectNewBookingToSales(attacker);
    const guideSale=await f.sales.getSalesProcess(sale.id);assert.ok(guideSale);
    assert.equal(guideSale.bookingId,null,intent);assert.equal(guideSale.name,"Alex Traveler",intent);assert.equal(guideSale.phone,"5551234",intent);
    assert.equal(f.sqlite.prepare("SELECT referral_code FROM booking_requests WHERE id=?").get(attacker)!.referral_code,null,intent);
    const invitation=await f.invitations.getSalesBookingInvitation(token);assert.ok(invitation,intent);
    assert.equal(invitation.sale.bookingId,null,intent);
    const completed=await f.invitations.completeSalesBookingInvitation(invitation,input);
    assert.equal(completed.started,true,intent);assert.notEqual(completed.bookingId,attacker,intent);
    assert.equal((await f.sales.getSalesForBooking(completed.bookingId))!.id,sale.id,intent);
    const separate=await f.sales.getSalesForBooking(attacker);assert.ok(separate);assert.equal(separate.guideId,null,intent);
    const handoff=f.sqlite.prepare("SELECT full_name,phone,party_size,referral_code FROM booking_requests WHERE id=?").get(completed.bookingId)!;
    assert.equal(handoff.full_name,"Alex Traveler",intent);assert.equal(handoff.phone,"5551234",intent);assert.equal(handoff.party_size,1,intent);
    assert.equal(handoff.referral_code,"columbus-uppercuts",intent);
    const spoofed=f.sqlite.prepare("SELECT full_name,phone,party_size FROM booking_requests WHERE id=?").get(attacker)!;
    assert.equal(spoofed.full_name,"Mallory Attacker",intent);assert.equal(spoofed.phone,"5559999",intent);assert.equal(spoofed.party_size,4,intent);
  }
});

test("website booking still continues an inquiry after its invitation expires or is revoked",async()=>{
  for (const stop of ["none","expired","revoked"]) {
    const f=await fixture(),guideId=f.guide();const sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
    if(stop!=="none") await f.invite(sale.id);
    if(stop==="expired") f.sqlite.exec("UPDATE inquiry_booking_invitations SET expires_at='2026-01-01T00:00:00Z'");
    if(stop==="revoked") f.sqlite.exec("UPDATE inquiry_booking_invitations SET revoked_at='2026-11-02T00:00:00Z'");
    const booked=f.booking();await f.sales.connectNewBookingToSales(booked);
    assert.equal((await f.sales.getSalesForBooking(booked))!.id,sale.id,stop);
    assert.equal(f.sqlite.prepare("SELECT referral_code FROM booking_requests WHERE id=?").get(booked)!.referral_code,"columbus-uppercuts",stop);
  }
});

test("sales runtime setup and migration are additive, idempotent and safe in either order",async()=>{
  const f=await fixture();f.guide();await f.salesStorage.ensureInquirySalesStorage();
  const migration=readFileSync(new URL("../drizzle/0026_mean_natasha_romanoff.sql",import.meta.url),"utf8");
  f.sqlite.exec(migration);f.sqlite.exec(migration);await f.salesStorage.ensureInquirySalesStorage();
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM inquiry_sales").get()!.n,1);
  assert.deepEqual(f.sqlite.prepare("PRAGMA foreign_key_check").all(),[]);
});

test("calendar synchronization advances only active inquiries, records the real appointment and leaves payment steps untouched",async()=>{
  const f=await fixture(),guideId=f.guide();
  let fail=false;const lookedUp:string[]=[];
  const calendar=await loadModule<typeof import("./inquiry-sales-calendar")>("lib/inquiry-sales-calendar.ts",{
    "cloudflare:workers":{env:f.runtime},"./inquiry-sales-storage":f.salesStorage,"./inquiry-sales":f.sales,
    "./consultation-calendar":{findCustomerConsultation:async(email:string)=>{lookedUp.push(email);if(fail)throw new Error("Unavailable");return {startsAt:"2026-11-05T15:00:00Z"};}},
  });
  await calendar.synchronizeInquiryConsultations();let sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
  assert.equal(sale.stage,"considering");assert.equal(sale.consultationStartsAt,"2026-11-05T15:00:00Z");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM agreement_invitations").get()!.n,0);assert.equal(f.emails.length,0);
  const closed=f.guide("closed@example.test");await f.sales.setSalesStage((await f.sales.getSalesForGuide(closed))!,"closed");
  const second=f.guide("second@example.test");fail=true;await calendar.synchronizeInquiryConsultations();
  assert.equal(lookedUp.includes("closed@example.test"),false);sale=await f.sales.getSalesForGuide(second);assert.equal(sale!.stage,"new");
});

test("owner sales endpoints reject unauthorized and cross-origin writes before loading customer data",async()=>{
  let owner:unknown=null,reads=0;
  const route=await loadModule<typeof import("../app/api/admin/inquiries/sales/[id]/route")>("app/api/admin/inquiries/sales/[id]/route.ts",{
    zod:{z},"@/lib/owner-auth":{requireOwner:async()=>owner},"@/lib/lead-request":requestHelpers,
    "@/lib/inquiry-sales":{getSalesProcess:async()=>{reads++;return null;}},"@/lib/inquiry-booking-invitations":{},
  });
  const request=(origin?:string)=>new Request("https://example.test/api/admin/inquiries/sales/g_test",{method:"PATCH",headers:origin?{Origin:origin}:{},body:JSON.stringify({action:"contacted"})});
  const params={params:Promise.resolve({id:"g_test"})};
  assert.equal((await route.PATCH(request("https://example.test"),params)).status,403);owner={email:"owner@example.test"};
  assert.equal((await route.PATCH(request("https://other.test"),params)).status,403);assert.equal((await route.PATCH(request(),params)).status,403);assert.equal(reads,0);
  const notes=await loadModule<typeof import("../app/api/admin/inquiries/sales/[id]/notes/route")>("app/api/admin/inquiries/sales/[id]/notes/route.ts",{
    zod:{z},"@/lib/owner-auth":{requireOwner:async()=>null},"@/lib/lead-request":requestHelpers,"@/lib/inquiry-sales":{},"@/lib/inquiry-notes":noteHelpers,
  });
  assert.equal((await notes.GET(request(),params)).status,403);
});

test("funnel counts follow guide inquiries and Indiana follow-up dates",async()=>{
  const f=await fixture(),id=f.guide();let sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  await f.sales.markSalesConsultation(sale);sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  assert.equal(salesFunnel([sale]).calls,1);assert.equal(salesFunnel([sale]).started,0);
  assert.equal(indianaDate(new Date("2026-11-03T02:00:00Z")),"2026-11-02");
});

test("saved residency holds, newsletter consent and manually entered traveler details survive an information-to-booking upgrade",async()=>{
  const f=await fixture(),id=f.booking();
  f.sqlite.prepare("UPDATE booking_requests SET seller_of_travel_state_resident=1,residence_state='CA',marketing_consent=1,marketing_consented_at='2026-10-01' WHERE id=?").run(id);
  f.sqlite.prepare("INSERT INTO travelers (booking_request_id,first_name,last_name,email,traveler_type,date_of_birth) VALUES (?,'Child','Traveler','parent@example.test','minor','2020-01-01')").run(id);
  const sale=await f.sales.getSalesForBooking(id);assert.ok(sale);
  const {context}=await f.invite(sale.id);
  await f.invitations.completeSalesBookingInvitation(context,input);
  const row=f.sqlite.prepare("SELECT seller_of_travel_state_resident,residence_state,marketing_consent,marketing_consented_at FROM booking_requests WHERE id=?").get(id)!;
  assert.equal(row.seller_of_travel_state_resident,1);assert.equal(row.residence_state,"CA");assert.equal(row.marketing_consent,1);assert.equal(row.marketing_consented_at,"2026-10-01");
  assert.equal(f.sqlite.prepare("SELECT first_name FROM travelers").get()!.first_name,"Child");
});

test("an existing agreement prevents the booking handoff from changing the inquiry",async()=>{
  const f=await fixture(),id=f.booking(),sale=await f.sales.getSalesForBooking(id);assert.ok(sale);
  const {context}=await f.invite(sale.id);
  const traveler=f.sqlite.prepare("INSERT INTO travelers (booking_request_id,first_name,last_name,email) VALUES (?,'Alex','Traveler','traveler@example.test') RETURNING id").get(id)!;
  f.sqlite.prepare("INSERT INTO agreement_invitations (traveler_id,token_hash,agreement_version,agreement_document_hash,expires_at) VALUES (?,'locked','1.0','hash','2026-12-01')").run(traveler.id!);
  await assert.rejects(f.invitations.completeSalesBookingInvitation(context,{...input,room:"private"}));
  assert.equal(f.sqlite.prepare("SELECT room_preference FROM booking_requests").get()!.room_preference,"shared");
});

test("a guide request for someone already reserved stays attached to their existing booking",async()=>{
  const f=await fixture(),book=f.booking("traveler@example.test","2026-10-01T12:00:00Z");
  f.sqlite.prepare("UPDATE booking_requests SET status='reserved',booking_intent='ready_to_book' WHERE id=?").run(book);
  await f.sales.loadSalesProcesses();
  const id=f.guide("traveler@example.test","2026-11-01T12:00:00Z");
  const sale=await f.sales.getSalesForGuide(id);assert.ok(sale);
  assert.equal(sale.bookingId,book);assert.equal(sale.stage,"reserved");assert.equal(nextSalesAction(sale,"2026-11-02"),null);
});

test("booking API uses the handoff once, retains the original referral, and leaves residency screening with the existing automation",async()=>{
  const f=await fixture(),guideId=f.guide();const sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
  const {token}=await f.invite(sale.id);
  const {drizzle}=await import("drizzle-orm/sqlite-proxy");
  const builders=await import("drizzle-orm"),schema=await import("../db/schema.ts"),safe=await import("./safe-error.ts"),referrals=await import("./salon-referrals.ts");
  const db=drizzle(async(sql,params,method)=>{const statement=f.sqlite.prepare(sql);if(method==="run"){statement.run(...params);return {rows:[]};}statement.setReturnArrays(true);return {rows:method==="get" ? statement.get(...params) as unknown as unknown[] : statement.all(...params) as unknown as unknown[][]};});
  f.runtime.TURNSTILE_SECRET_KEY="test";f.runtime.AUTOMATED_BOOKING_ENABLED="true";
  let automationCalls=0,notifications=0;
  const route=await loadModule<typeof import("../app/api/booking-requests/route")>("app/api/booking-requests/route.ts",{
    "@/lib/trip-guide":await import("./trip-guide.ts"),
    "@/lib/booking-meals": { ensureBookingMealsStorage: async () => {} },
    "@/lib/trip-availability":await import("./trip-availability.ts"),"@/db/schema":schema,"@/db":{getDb:()=>db},"drizzle-orm":builders,"cloudflare:workers":{env:f.runtime},zod:{z},
    "@/lib/mailerlite":{addConsentedSubscriber:async()=>{throw new Error("No new marketing consent");}},
    "@/lib/owner-notification":{sendOwnerInquiryNotification:async(value:{referralCode:string})=>{assert.equal(value.referralCode,"columbus-uppercuts");notifications++;return "sent";}},
    "@/lib/booking-automation":{startAutomatedReadyToBookFlow:async(value:{inquiryId:number})=>{automationCalls++;const row=f.sqlite.prepare("SELECT seller_of_travel_state_resident,residence_state FROM booking_requests WHERE id=?").get(value.inquiryId)!;assert.equal(row.seller_of_travel_state_resident,1);assert.equal(row.residence_state,"FL");f.sqlite.prepare("UPDATE booking_requests SET automated_booking_status='blocked' WHERE id=?").run(value.inquiryId);return "blocked";}},
    "@/lib/safe-error":safe,"@/lib/square-config":{getSquareEnvironment:()=>"production"},"@/lib/salon-referrals":referrals,
    "@/lib/inquiry-sales":f.sales,"@/lib/inquiry-booking-invitations":f.invitations,"@/lib/lead-request":requestHelpers,
  });
  const original=globalThis.fetch;
  globalThis.fetch=async()=>Response.json({success:true,action:"booking_inquiry"});
  try {
    const post=()=>route.POST(new Request("https://example.test/api/booking-requests",{method:"POST",headers:{Origin:"https://example.test","Content-Type":"application/json",cookie:"cp_travel_referral=gossip-nails"},body:JSON.stringify({...input,departure:"2027-12-27",sellerOfTravelStateResident:true,residenceState:"FL",contactConsent:true,bookingIntent:"ready_to_book",turnstileToken:"test",bookingInvitationToken:token})}));
    const response=await post();assert.equal(response.status,201);assert.equal(f.sqlite.prepare("SELECT departure FROM booking_requests").get()!.departure,"2027-12-27");assert.equal((await response.json() as {automationStatus:string}).automationStatus,"blocked");
    const repeat=await post();assert.equal(repeat.status,200);assert.equal((await repeat.json() as {automationStatus:string}).automationStatus,"blocked");
    assert.equal(automationCalls,1);assert.equal(notifications,1);assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,1);
  } finally {globalThis.fetch=original;}
});

test("Sandbox records and another trip cannot enter the production handoff or suppress production consultation reminders",async()=>{
  for (const mutation of ["square_environment='sandbox'","trip_slug='another-trip'"]) {
    const f=await fixture(),id=f.booking();f.sqlite.prepare(`UPDATE booking_requests SET ${mutation} WHERE id=?`).run(id);
    const sale=await f.sales.getSalesForBooking(id);assert.ok(sale);
    await assert.rejects(f.invitations.sendSalesBookingInvitation(sale,crypto.randomUUID()));
    assert.equal(f.emails.length,0);
    if(sale.squareEnvironment==="sandbox") {await assert.rejects(f.sales.markSalesConsultation(sale));assert.equal(f.sqlite.prepare("SELECT count(*) n FROM consultation_bookings").get()!.n,0);}
  }
});

test("secure booking stores the chosen meal upgrade atomically and replay cannot change it", async () => {
  const f=await fixture(),guideId=f.guide(); const sale=await f.sales.getSalesForGuide(guideId); assert.ok(sale);
  const {context}=await f.invite(sale.id);
  const result=await f.invitations.completeSalesBookingInvitation(context,{...input,allMealsIncluded:true});
  assert.equal(result.started,true);
  assert.equal(f.sqlite.prepare("SELECT all_meals_included FROM booking_meal_preferences WHERE booking_request_id=?").get(result.bookingId)!.all_meals_included,1);
  const replay=await f.invitations.completeSalesBookingInvitation(context,{...input,allMealsIncluded:false});
  assert.equal(replay.started,false);
  assert.equal(f.sqlite.prepare("SELECT all_meals_included FROM booking_meal_preferences WHERE booking_request_id=?").get(result.bookingId)!.all_meals_included,1);
});

test("changing the meal choice during an unsigned handoff adjusts existing traveler pricing once", async () => {
  for (const previous of [false,true]) {
    const f=await fixture(),id=f.booking();
    const sale=await f.sales.getSalesForBooking(id); assert.ok(sale);
    f.sqlite.prepare("INSERT INTO booking_meal_preferences VALUES (?,?)").run(id,previous?1:0);
    f.sqlite.prepare("INSERT INTO travelers (booking_request_id,first_name,last_name,email,confirmed_trip_price_cents,confirmed_occupancy) VALUES (?,'Alex','Traveler','traveler@example.test',?,'shared')").run(id,previous?300_000:287_500);
    const {context}=await f.invite(sale.id);
    const result=await f.invitations.completeSalesBookingInvitation(context,{...input,allMealsIncluded:!previous});
    assert.equal(result.started,true);
    assert.equal(f.sqlite.prepare("SELECT confirmed_trip_price_cents FROM travelers").get()!.confirmed_trip_price_cents,previous?287_500:300_000);
    await f.invitations.completeSalesBookingInvitation(context,{...input,allMealsIncluded:!previous});
    assert.equal(f.sqlite.prepare("SELECT confirmed_trip_price_cents FROM travelers").get()!.confirmed_trip_price_cents,previous?287_500:300_000);
  }
});

test("retiree guide offer carries through secure booking, agreements and payment portal without selecting an upgrade", async () => {
  const {drizzle}=await import("drizzle-orm/sqlite-proxy");
  const builders=await import("drizzle-orm"), schema=await import("../db/schema.ts");
  for (const [partySize,room,total] of [[1,"shared",300_000],[2,"shared",600_000],[1,"private",339_900]] as const) {
    const f=await fixture(),guideId=f.guide();
    f.sqlite.prepare("UPDATE trip_guide_leads SET travel_timing='december_2027' WHERE id=?").run(guideId);
    f.sqlite.prepare("INSERT INTO trip_guide_submissions (id,lead_id,source,form_id,utm_content,created_at) VALUES (?,?,'website','retiree_december_2027',?,'2026-11-01T12:00:00Z')").run(crypto.randomUUID(),guideId,partySize===2?"gift":"winter");
    const sale=await f.sales.getSalesForGuide(guideId); assert.ok(sale);
    const {context}=await f.invite(sale.id);
    assert.equal(context.offerId,"retiree_december_2027");
    await assert.rejects(f.invitations.completeSalesBookingInvitation(context,{...input,departure:"2027-06-01"}),/December 27/);
    assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,0);
    const result=await f.invitations.completeSalesBookingInvitation(context,{...input,departure:"2027-12-27",partySize,room,allMealsIncluded:false});
    assert.equal(f.sqlite.prepare("SELECT all_meals_included FROM booking_meal_preferences WHERE booking_request_id=?").get(result.bookingId)!.all_meals_included,1);
    const db=drizzle(async(query,params,method)=>{
      const stmt=f.sqlite.prepare(query);if(method==="run"){stmt.run(...params);return{rows:[]};}
      stmt.setReturnArrays(true);return{rows:method==="get"?stmt.get(...params) as unknown as unknown[]:stmt.all(...params) as unknown as unknown[][]};
    });
    f.runtime.AUTOMATED_BOOKING_ENABLED="true";
    let signed=false;
    const deliveries:Record<string,unknown>[]=[];
    const deliver=async(value:Record<string,unknown>)=>{deliveries.push(value);return{sentAt:new Date().toISOString(),messageId:"test"};};
    const stubs={
      "cloudflare:workers":{env:f.runtime},"drizzle-orm":builders,"@/db":{getDb:()=>db},"@/db/schema":schema,
      "@/lib/residency-review":await import("./residency-review.ts"),"@/lib/square-config":await import("./square-config.ts"),"@/lib/safe-error":await import("./safe-error.ts"),
      "@/lib/traveler-agreement":await import("./traveler-agreement.ts"),"@/lib/payment-schedule":await import("./payment-schedule.ts"),"@/lib/trip-pricing":await import("./trip-pricing.ts"),
      "@/lib/booking-meals":await loadModule<typeof import("./booking-meals")>("lib/booking-meals.ts",{"cloudflare:workers":{env:f.runtime}}),
      "@/lib/agreement-readiness":{getAgreementReadiness:async()=>({readyForInvoice:signed})},
      "@/lib/mailersend-transactional":{sendAgreementInvitationEmail:deliver,sendPaymentChoiceInvitationEmail:deliver,sendTravelerListInvitationEmail:deliver},
    };
    const flow=await loadModule<typeof import("./booking-automation")>("lib/booking-automation.ts",stubs);
    const booking={inquiryId:result.bookingId,requestUrl:"https://example.test/"};
    assert.equal(await flow.startAutomatedReadyToBookFlow(booking),partySize===1?"agreements_sent":"traveler_list_sent");
    if(partySize>1){
      for(let i=0;i<partySize;i++) f.sqlite.prepare("INSERT INTO travelers (booking_request_id,first_name,last_name,email,traveler_type) VALUES (?,'Test',? ,?,'adult')").run(result.bookingId,`Traveler${i}`,`test${i}@example.test`);
      await flow.continueAutomatedBookingAfterTravelerList(booking);
    }
    for(const row of f.sqlite.prepare("SELECT agreement_document_json FROM agreement_invitations").all()){
      assert.match(String(row.agreement_document_json),/All meals during the eight-day Vietnam tour are included/);
      assert.match(String(row.agreement_document_json),room==="private"?/\$3,399\.00/:/\$3,000\.00/);
    }
    await flow.continueAutomatedBookingAfterAgreement(booking);
    assert.equal(f.sqlite.prepare("SELECT count(*) n FROM payment_preference_invitations").get()!.n,0);
    signed=true;await flow.continueAutomatedBookingAfterAgreement(booking);
    const paymentEmail=deliveries.find(value=>String(value.invitationUrl).includes("/payment-preference/"));assert.ok(paymentEmail);
    const token=new URL(String(paymentEmail.invitationUrl)).pathname.split("/").at(-1)!;
    const payment=await loadModule<typeof import("./payment-preference-invitation")>("lib/payment-preference-invitation.ts",stubs);
    const portal=await payment.getPaymentPreferenceInvitation(token);
    assert.equal(portal.status,"ready");assert.ok(portal.status==="ready");
    assert.equal(portal.bookingTotalCents,total);
    assert.equal(portal.depositAmountCents,partySize*50_000);
    assert.equal(portal.remainingBalanceCents,total-partySize*50_000);
    assert.equal(portal.finalPaymentDeadline,"2027-10-27");
  }
});

test("later guide submissions do not change an issued booking link's meal offer",async()=>{
  const f=await fixture(),guideId=f.guide();
  f.sqlite.prepare("INSERT INTO trip_guide_submissions (id,lead_id,source,form_id,created_at) VALUES (?,?,'website','retiree_december_2027','2026-11-01T12:00:00Z')").run(crypto.randomUUID(),guideId);
  const sale=await f.sales.getSalesForGuide(guideId);assert.ok(sale);
  const {token,context}=await f.invite(sale.id);
  const future=new Date(Date.now()+60_000).toISOString();
  f.sqlite.prepare("INSERT INTO trip_guide_submissions (id,lead_id,source,form_id,created_at) VALUES (?,?,'website','',?)").run(crypto.randomUUID(),guideId,future);
  assert.equal((await f.invitations.getSalesBookingInvitation(token))!.offerId,context.offerId);
});

test("couples share searchable contact information without merging sources, notes or consultation history",async()=>{
  const f=await fixture(),primary=f.guide("rachel@example.test"),partner=f.guide("jay@example.test"),third=f.guide("other@example.test");
  f.sqlite.prepare("UPDATE trip_guide_leads SET first_name='Rachel Example',phone='' WHERE id=?").run(primary);
  f.sqlite.prepare("UPDATE trip_guide_leads SET first_name='Jay Example',phone='+19374239720' WHERE id=?").run(partner);
  const first=await f.sales.getSalesForGuide(primary),second=await f.sales.getSalesForGuide(partner);assert.ok(first);assert.ok(second);
  await f.sales.saveLeadSource(first,"Unknown","owner@example.test");await f.sales.saveLeadSource(second,"Trung","owner@example.test");
  await f.sales.markSalesConsultation(first,"2026-12-10T21:30:00Z");
  await f.sales.saveSalesNote(second,{id:crypto.randomUUID(),body:"Partner's note"},"owner@example.test");
  await assert.rejects(f.sales.linkCouple(first,primary,"owner@example.test"),/different/);
  await f.sales.linkCouple(first,partner,"owner@example.test");
  await assert.rejects(f.sales.linkCouple(second,third,"owner@example.test"),/already grouped/);
  const inbox=await loadModule<typeof import('./lead-inbox')>('lib/lead-inbox.ts',{'cloudflare:workers':{env:f.runtime},'./trip-guide-storage':f.guideStorage,'./followup-history':f.history,'./inquiry-sales-storage':f.salesStorage,'./qa-intake-storage':{ensureQaIntakeStorage:async()=>{}}});
  const leads=(await inbox.loadLeadInbox(null)).leads;
  const row=leads.find(l=>l.id===primary)!;assert.equal(row.partner_name,"Jay Example");assert.equal(row.partner_phone,"+19374239720");assert.equal(row.lead_source,"Unknown");
  assert.equal(leads.find(l=>l.id===partner)!.couple_primary_id,primary);
  assert.equal((await f.sales.getSalesProcess(second.id))!.leadSource,"Trung");
  assert.equal((await f.sales.getSalesProcess(first.id))!.consultationStartsAt,"2026-12-10T21:30:00Z");
  assert.equal((await f.sales.loadSalesNotes(second))[0].body,"Partner's note");
  await f.sales.unlinkCouple(second,"owner@example.test");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM inquiry_couples").get()!.n,0);
  assert.equal((await inbox.loadLeadInbox(null)).leads.find(l=>l.id===primary)!.partner_id,null);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads").get()!.n,3);
});

test("interest defaults to Unknown and saves all three levels independently per lead",async()=>{
  const f=await fixture(), a=f.guide("one@example.test"), b=f.guide("two@example.test");
  const sale=await f.sales.getSalesForGuide(a);assert.ok(sale);
  assert.equal(sale.interestLevel,"Unknown");
  for(const level of ["High","Ambivalent","Unknown"] as const){
    await f.sales.saveInterestLevel(sale,level);
    assert.equal((await f.sales.getSalesForGuide(a))?.interestLevel,level);
    assert.equal((await f.sales.getSalesForGuide(b))?.interestLevel,"Unknown");
  }
});
