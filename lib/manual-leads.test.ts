import assert from "node:assert/strict";
import test from "node:test";
import { databaseFixture, loadModule } from "../test-support/lead-fixture.ts";
import { manualLeadSchema, normalizedLeadPhone } from "./manual-lead-input.ts";
import { guideEmailState } from "./guide-email-state.ts";
import { sameOrigin, boundedBody } from "./lead-request.ts";

async function fixture() {
  const f = databaseFixture(), runtime = {DB:f.db};
  const storage = await loadModule<typeof import("./trip-guide-storage")>("lib/trip-guide-storage.ts",{"cloudflare:workers":{env:runtime}});
  const history = await loadModule<typeof import("./followup-history")>("lib/followup-history.ts",{"cloudflare:workers":{env:runtime},"./trip-guide-storage":storage});
  const salesStorage = await loadModule<typeof import("./inquiry-sales-storage")>("lib/inquiry-sales-storage.ts",{"cloudflare:workers":{env:runtime},"./followup-history":history});
  const manual = await loadModule<typeof import("./manual-leads")>("lib/manual-leads.ts",{"cloudflare:workers":{env:runtime},"./trip-guide-storage":storage,"./inquiry-sales-storage":salesStorage,"./manual-lead-input.ts":{normalizedLeadPhone}});
  const route = await loadModule<typeof import("../app/api/admin/inquiries/manual/route")>("app/api/admin/inquiries/manual/route.ts",{
    "@/lib/owner-auth":{requireOwner:async()=>owner ? {email:"owner@example.test"} : null},
    "@/lib/lead-request":{sameOrigin,boundedBody},"@/lib/manual-lead-input":{manualLeadSchema},"@/lib/manual-leads":manual,
  });
  let owner = true;
  const input = manualLeadSchema.parse({id:crypto.randomUUID(),name:"Sample Traveler",email:"sample@example.test",phone:"+1 (317) 555-0100",source:"manual_facebook",note:"Prefers food experiences",nextAction:"Call lead",followUpDate:"2026-12-06"});
  const request=(value:unknown,origin="https://example.test")=>new Request("https://example.test/api/admin/inquiries/manual",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify(value)});
  return {...f,manual,route,input,storage,request,setOwner:(value:boolean)=>{owner=value;}};
}

test("manual entry saves contact, private note and call task atomically without email or consent",async()=>{
  const f=await fixture();
  assert.equal((await f.route.POST(f.request(f.input))).status,201);
  const lead=f.sqlite.prepare("SELECT * FROM trip_guide_leads").get()!;
  assert.equal(lead.first_name,f.input.name);assert.equal(lead.contact_consented_at,"");assert.equal(lead.marketing_consent,0);
  assert.equal(lead.guide_email_status,"not_requested");assert.equal(lead.mailerlite_status,"not_requested");
  assert.equal(f.sqlite.prepare("SELECT followup_mode FROM trip_guide_submission_preferences").get()!.followup_mode,"manual");
  assert.equal(f.sqlite.prepare("SELECT next_action FROM inquiry_sales").get()!.next_action,"Call lead");
  assert.equal(f.sqlite.prepare("SELECT source FROM inquiry_lead_sources").get()!.source,"Facebook");
  assert.equal(f.sqlite.prepare("SELECT follow_up_date FROM inquiry_sales").get()!.follow_up_date,"2026-12-06");
  assert.match(String(f.sqlite.prepare("SELECT body FROM inquiry_sales_notes").get()!.body),/food experiences/);
  assert.equal(f.sqlite.prepare("SELECT created_by FROM inquiry_sales_notes").get()!.created_by,"owner@example.test");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM booking_requests").get()!.n,0);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_reminders").get()!.n,0);
  assert.equal(guideEmailState(lead as never).bucket,"guide_inactive");
  assert.deepEqual(f.sqlite.prepare("PRAGMA foreign_key_check").all(),[]);
});
test("manual lead attribution can record a named referrer separately from entry method",async()=>{
  const f=await fixture();
  assert.equal((await f.route.POST(f.request({...f.input,source:"manual",leadSource:"Trung"}))).status,201);
  assert.equal(f.sqlite.prepare("SELECT source FROM inquiry_lead_sources").get()!.source,"Trung");
  assert.equal(f.sqlite.prepare("SELECT source FROM trip_guide_leads").get()!.source,"manual");
  assert.equal(f.sqlite.prepare("SELECT contact_consent FROM trip_guide_submission_preferences").get()!.contact_consent,0);
});

test("retries are idempotent and duplicate email/US phone formats preserve existing history",async()=>{
  const f=await fixture();await f.manual.createManualLead(f.input,"owner@example.test");
  await f.manual.createManualLead(f.input,"owner@example.test");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM inquiry_sales_notes").get()!.n,1);
  for(const change of [{phone:"3175550101"},{email:"other@example.test",phone:"317-555-0100"}]) {
    const result=await f.route.POST(f.request({...f.input,...change,id:crypto.randomUUID()}));
    assert.equal(result.status,409);assert.equal(((await result.json()) as {href:string}).href,`/admin/inquiries/guide/${f.input.id}`);
  }
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads").get()!.n,1);
});

test("multiple phone-only leads are stored without invented emails; real emails remain unique",async()=>{
  const f=await fixture();
  for(const phone of ["3175550101","3175550102"]) await f.manual.createManualLead({...f.input,id:crypto.randomUUID(),email:"",phone},"owner@example.test");
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads WHERE email=''").get()!.n,2);
  await f.manual.createManualLead(f.input,"owner@example.test");
  await assert.rejects(f.manual.createManualLead({...f.input,id:crypto.randomUUID()},"owner@example.test"));
});

test("failed note insert rolls back the entire new contact",async()=>{
  const f=await fixture();
  f.sqlite.exec("CREATE TRIGGER fail_manual_note BEFORE INSERT ON inquiry_sales_notes BEGIN SELECT RAISE(ABORT,'simulated failure'); END");
  await assert.rejects(f.manual.createManualLead(f.input,"owner@example.test"));
  for(const table of ["trip_guide_leads","trip_guide_submissions","inquiry_sales","inquiry_followup_history"]) assert.equal(f.sqlite.prepare(`SELECT count(*) n FROM ${table}`).get()!.n,0);
});
test("email-only contacts save without invented phones, and a contact method is required",async()=>{
  const f=await fixture();
  for (const email of ["first@example.test","second@example.test"]) {
    assert.equal((await f.route.POST(f.request({...f.input,id:crypto.randomUUID(),phone:"",email}))).status,201);
  }
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads WHERE phone=''").get()!.n,2);
  assert.equal((await f.route.POST(f.request({...f.input,id:crypto.randomUUID(),phone:"",email:"first@example.test"}))).status,409);
  assert.equal((await f.route.POST(f.request({...f.input,id:crypto.randomUUID(),phone:"",email:""}))).status,400);
});

test("manual endpoint rejects non-owner, cross-origin and malformed entries",async()=>{
  const f=await fixture();
  assert.equal((await f.route.POST(f.request(f.input,"https://other.test"))).status,403);
  f.setOwner(false);assert.equal((await f.route.POST(f.request(f.input))).status,403);f.setOwner(true);
  for(const invalid of [{phone:"123"},{email:"not-email"},{name:""},{followUpDate:"2026-02-31"},{marketingConsent:true}]) assert.equal((await f.route.POST(f.request({...f.input,...invalid}))).status,400);
  assert.equal(f.sqlite.prepare("SELECT count(*) n FROM trip_guide_leads").get()!.n,0);
});

test("existing email index upgrades safely and accepts ordinary public insert conflict handling",async()=>{
  const f=await fixture();
  f.sqlite.exec("DROP INDEX trip_guide_leads_email_unique; CREATE UNIQUE INDEX trip_guide_leads_email_unique ON trip_guide_leads(email)");
  await f.storage.ensureTripGuideStorage();
  assert.match(String(f.sqlite.prepare("SELECT sql FROM sqlite_master WHERE name='trip_guide_leads_email_unique'").get()!.sql),/WHERE/);
  await f.manual.createManualLead(f.input,"owner@example.test");
  assert.equal(f.sqlite.prepare("INSERT INTO trip_guide_leads SELECT * FROM trip_guide_leads WHERE true ON CONFLICT DO NOTHING RETURNING id").all().length,0);
});
