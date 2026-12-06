import assert from "node:assert/strict";
import test from "node:test";
import type { DashboardInquiry } from "../app/admin/inquiries/dashboard-types";
import type { GuideLeadRow } from "./lead-inbox";
import { prioritizeInquiries, buildInquiryFeed, feedCreatedAt, feedDeparture, feedIsActive, feedIsNew, feedIsProductionBooking, feedMatchesSearch, feedStage, filterInquiryFeed } from "./inquiry-feed.ts";

const booking = (changes: Partial<DashboardInquiry> = {}) => ({ id: 1, email: "traveler@example.test", fullName: "Traveler Example", phone: "123", status: "considering", createdAt: "2026-11-01T12:00:00Z", departure: "2027-06-01", squareEnvironment: "production", ...changes }) as DashboardInquiry;
const guide = (changes: Partial<GuideLeadRow> = {}) => ({ id: crypto.randomUUID(), first_name: "Traveler Example", email: "traveler@example.test", phone: "123", city: "Not provided", source: "website", sources: "website", status: "new", travel_timing: "not_sure", booking_id: null, campaign: "Vietnam June", referral_code: null, ...changes }) as GuideLeadRow;

test("guide requests appear as active inquiries without fabricated bookings", () => {
  const lead = guide();
  const entries = buildInquiryFeed([], [lead]);
  assert.equal(entries.length, 1); assert.equal(entries[0].kind, "guide");
  assert.equal(feedIsActive(entries[0]), true); assert.equal(feedIsNew(entries[0]), true);
  assert.equal("inquiry" in entries[0], false);
  assert.equal(feedDeparture(entries[0]), "flexible");
});

test("matching production booking shows one row and preserves the guide and original booking", () => {
  const inquiry = booking({ email: " Traveler@Example.test " });
  const lead = guide({ booking_id: 1 });
  const entries = buildInquiryFeed([inquiry], [lead]);
  assert.equal(entries.length, 1); assert.equal(entries[0].kind, "booking");
  if (entries[0].kind !== "booking") throw new Error("Expected booking entry");
  assert.equal(entries[0].inquiry, inquiry); assert.equal(entries[0].guide, lead);
  assert.equal("guide" in inquiry, false);
  assert.equal(feedMatchesSearch(entries[0], "vietnam june"), true);
  assert.equal(feedIsNew(entries[0]), false);
});

test("unmatched, Sandbox, or closed bookings cannot hide an active guide request", () => {
  for (const inquiry of [booking({ id: 2 }), booking({ squareEnvironment: "sandbox" }), booking({ email: "other@example.test" }), booking({ status: "closed" })]) {
    const entries = buildInquiryFeed([inquiry], [guide({ booking_id: 1 })]);
    assert.equal(entries.length, 2); assert.equal(entries[1].kind, "guide");
    assert.equal(feedIsActive(entries[1]), true);
  }
  const entries = buildInquiryFeed([booking({ status: "closed" })], [guide({ status: "closed", booking_id: 1 })]);
  assert.equal(entries.length, 1); assert.equal(feedIsActive(entries[0]), false);
});

test("guide stages and search work in the common list without guessing a departure", () => {
  const entries = buildInquiryFeed([], [guide({ status: "contacted", city: "Bloomington" }), guide({ status: "consultation_booked", travel_timing: "june_2027" }), guide({ status: "closed", travel_timing: "future" })]);
  assert.deepEqual(entries.map(feedStage), ["considering", "considering", "closed"]);
  assert.deepEqual(entries.map(feedIsActive), [true, true, false]);
  assert.deepEqual(entries.map(feedDeparture), ["flexible", "2027-06-01", "flexible"]);
  assert.equal(feedMatchesSearch(entries[0], " BLOOMINGTON "), true);
  assert.equal(feedMatchesSearch(entries[0], "traveler@example.test"), true);
  assert.equal(feedMatchesSearch(entries[0], "missing"), false);
});


test("renewed guide requests resurface using their latest activity while retaining the original date", () => {
  const original="2026-10-01T12:00:00Z", renewed="2026-11-02T12:00:00Z";
  const lead=guide({ created_at: original, renewed_at: renewed });
  const entry=buildInquiryFeed([], [lead])[0];
  assert.equal(feedCreatedAt(entry),renewed); assert.equal(lead.created_at,original);
  const attached=buildInquiryFeed([booking()], [{ ...lead, booking_id: 1 }])[0];
  assert.equal(feedCreatedAt(attached),renewed); assert.equal(feedIsNew(attached),false);
});


test("guide leads map every new summer interest to its exact departure", () => {
  const dates = [["june_15_2027", "2027-06-15"], ["june_29_2027", "2027-06-29"], ["july_13_2027", "2027-07-13"], ["july_27_2027", "2027-07-27"], ["august_10_2027", "2027-08-10"]] as const;
  for (const [timing, departure] of dates) assert.equal(feedDeparture(buildInquiryFeed([], [guide({ travel_timing: timing })])[0]), departure);
});

test("a traveler can find their booking even when someone else is the primary contact", () => {
  const entry = buildInquiryFeed([booking({ id: 27, fullName: "Gift Buyer", travelers: [
    { id: 3, firstName: "Jém", lastName: "Busse", email: "jem@example.test", dateOfBirth: "1960-09-09" } as DashboardInquiry["travelers"][number],
  ] })], [])[0];
  for (const query of ["Jem", "busse", "  JEM   BUSSE  ", "Busse Jem", "jem@example.test", "#27"]) {
    assert.equal(feedMatchesSearch(entry, query), true, query);
  }
  assert.equal(feedMatchesSearch(entry, "1960-09-09"), false);
  assert.equal(feedMatchesSearch(entry, "Jem missing"), false);
});

test("bookings view includes production records at every stage without guide-only or Sandbox records", () => {
  const entries = buildInquiryFeed([
    booking({ id: 1, status: "reserved" }), booking({ id: 2, status: "closed" }),
    booking({ id: 3, status: "new" }), booking({ id: 4, squareEnvironment: "sandbox" }),
  ], [guide()]);
  assert.deepEqual(entries.filter(feedIsProductionBooking).map(entry => entry.key), ["booking-1", "booking-2", "booking-3"]);
});

test("name searches find reserved and closed bookings despite saved filters; clearing search restores filtering", () => {
  const entries = buildInquiryFeed([
    booking({ id: 1, fullName: "Jem Busse", status: "reserved" }),
    booking({ id: 2, fullName: "Jem Busse", status: "closed", departure: "2027-07-13" }),
    booking({ id: 3, fullName: "Another Traveler", status: "new" }),
  ], []);
  const onlyNew = (entry: typeof entries[number]) => feedStage(entry) === "new";
  assert.deepEqual(filterInquiryFeed(entries, "Jem Busse", onlyNew).map(entry => entry.key), ["booking-1", "booking-2"]);
  assert.deepEqual(filterInquiryFeed(entries, " ", onlyNew).map(entry => entry.key), ["booking-3"]);
  assert.equal(filterInquiryFeed(entries, "nobody", onlyNew).length, 0);
});

test("couple appears once and can be found using either contact including formatted phone numbers",()=>{
  const primary=guide({id:"first",first_name:"Rachel Example",email:"rachel@example.test",phone:"",couple_primary_id:"first",partner_id:"second",partner_name:"Jay Example",partner_email:"jay@example.test",partner_phone:"+19374239720"});
  const partner=guide({id:"second",first_name:"Jay Example",email:"jay@example.test",phone:"+19374239720",couple_primary_id:"first",partner_id:"first",partner_name:"Rachel Example",partner_email:"rachel@example.test"});
  const entries=buildInquiryFeed([],[partner,primary]);assert.equal(entries.length,1);assert.equal(entries[0].guide?.id,"first");
  for(const query of ["Rachel","Jay","rachel@example.test","jay@example.test","9374239720","(937) 423-9720","+1 937 423 9720"]){assert.equal(feedMatchesSearch(entries[0],query),true,query);}
  assert.equal(feedMatchesSearch(entries[0],"missing@example.test"),false);
  assert.equal(buildInquiryFeed([],[partner]).length,1,"partial lists never hide the only available member");
});

test("booking in progress, open consultations and High interest precede other leads in stable order",()=>{
  const entries=buildInquiryFeed([booking({id:20}),booking({id:21,status:"booking_in_progress"})],[
    guide({id:"ordinary"}),guide({id:"couple",partner_id:"partner"}),guide({id:"high"}),guide({id:"completed"}),guide({id:"archived"})
  ]);
  const base={guideId:null,bookingId:null,stage:"considering",consultationBookedAt:null,consultationCompletedAt:null};
  const ranked=prioritizeInquiries(entries,[
    {...base,bookingId:20,interestLevel:"High"},
    {...base,guideId:"high",interestLevel:"High"},
    {...base,guideId:"partner",consultationBookedAt:"2026-12-01"},
    {...base,guideId:"completed",consultationBookedAt:"2026-12-01",consultationCompletedAt:"2026-12-03"},
    {...base,guideId:"archived",stage:"booking_in_progress",archivedAt:"2026-12-04"},
  ]);
  assert.deepEqual(ranked.map(row=>row.key),["booking-21","guide-couple","booking-20","guide-high","guide-ordinary","guide-completed","guide-archived"]);
});
