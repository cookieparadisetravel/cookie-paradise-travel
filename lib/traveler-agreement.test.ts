import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fixedPriceAgreement from "./traveler-agreement-v1-4.json" with { type: "json" };
import revisedAgreement from "./traveler-agreement-v1-1.json" with { type: "json" };
import originalAgreement from "./traveler-agreement-v1.json" with { type: "json" };
import {
  buildPersonalizedTravelerAgreement,
  canonicalizeAgreement,
  currentTravelerAgreement,
  hashAgreementDocument,
  parseAgreementDocument,
  prepareAgreementInvitation,
} from "./traveler-agreement.ts";

const previousPhone = "+1 (812) 508-9675";
const currentPhone = "+1 (812) 900-4334";
const expectedSections = structuredClone(fixedPriceAgreement.sections);
const parties = expectedSections[0].blocks[0].segments![0];
parties.text = parties.text.replace(previousPhone, currentPhone);

test("only the company phone changes for fresh agreements, with or without the meal rider", async () => {
  for (const allMealsIncluded of [false, true]) {
    const booking = {
      travelerName: "Sample Traveler", departure: "2027-06-01", occupancy: "Shared double/twin room",
      tripPriceCents: allMealsIncluded ? 300_000 : 287_500, allMealsIncluded,
    };
    const prepared = await prepareAgreementInvitation(booking);
    const document = canonicalizeAgreement(prepared.personalizedAgreement);
    assert.equal(document.split(currentPhone).length - 1, 2);
    assert.ok(!document.includes(previousPhone));
    assert.equal(prepared.agreementHash, await hashAgreementDocument(prepared.personalizedAgreement));

    const saved = document.replaceAll(currentPhone, previousPhone);
    const old = parseAgreementDocument(saved)!;
    const oldHash = await hashAgreementDocument(old);
    assert.deepEqual(prepared.matchingHashes, [prepared.agreementHash, oldHash]);
    assert.notEqual(prepared.agreementHash, oldHash);
    const changed = await prepareAgreementInvitation({ ...booking, tripPriceCents: booking.tripPriceCents + 100 });
    assert.ok(!changed.matchingHashes.includes(oldHash));
    assert.ok(!changed.matchingHashes.includes(prepared.agreementHash));
    assert.equal(canonicalizeAgreement(old), saved);
  }
  assert.ok(JSON.stringify(fixedPriceAgreement).includes(previousPhone));
});

test("Agreement 1.4 contains the approved contact, cancellation and safety terms", () => {
  const canonical = canonicalizeAgreement(currentTravelerAgreement);
  assert.equal(currentTravelerAgreement.version, "1.4");
  assert.equal(currentTravelerAgreement.effectiveDate, "November 23, 2026");
  assert.match(canonical, /3346 Cox Ln\., Columbus, IN 47203/u);
  assert.match(canonical, /trung@cookieparadise\.co/u);
  assert.match(canonical, /Package price per traveler/u);
  assert.match(canonical, /The greater of \$500 or 50% of that traveler’s Trip Price/u);
  assert.match(canonical, /cannabis or marijuana in any form/u);
  assert.match(canonical, /TO THE FULLEST EXTENT PERMITTED BY LAW/u);
  assert.doesNotMatch(canonical, /Blank or estimated entries do not authorize a charge/u);
});

test("includes the approved front-sheet summary without changing the full agreement", async () => {
  const agreement = buildPersonalizedTravelerAgreement({
    travelerName: "Summary Traveler", departure: "2027-06-01", occupancy: "Shared double/twin room", tripPriceCents: 287_500,
  });
  assert.equal(agreement.sections[1].heading, "California travel disclosures");
  assert.deepEqual(agreement.sections.slice(2, -1), expectedSections);
  const summary = agreement.executiveSummary;
  assert.ok(summary);
  assert.equal(summary.items.length, 12);
  assert.match(summary.items.find((item) => item.label === "Price and room arrangements")!.text, /only to a traveler staying alone.*Couples can share a room with a queen bed or separate beds/u);
  assert.match(summary.items.find((item) => item.label === "If you cancel")!.text, /If you have paid less than that charge, you must pay the difference/u);
  const withoutSummary = { ...agreement };
  delete withoutSummary.executiveSummary;
  assert.notEqual(await hashAgreementDocument(agreement), await hashAgreementDocument(withoutSummary));
});

test("legacy saved agreements retain their exact contents and hash", async () => {
  const saved = JSON.stringify(originalAgreement);
  const parsed = parseAgreementDocument(saved);
  assert.ok(parsed);
  assert.equal(parsed.executiveSummary, undefined);
  assert.equal(canonicalizeAgreement(parsed), saved);
  assert.equal(await hashAgreementDocument(parsed), createHash("sha256").update(saved).digest("hex"));
});

test("registration disclosures preserve existing contract terms and both historical versions", async () => {
  const current = canonicalizeAgreement(currentTravelerAgreement);
  assert.match(current, /CST 2176084-40/);
  assert.match(current, /Registration valid November 23, 2026–November 22, 2027/);
  assert.match(current, /This business has a trust account/);
  assert.match(current, /not a participant in the California Travel Consumer Restitution Fund/);
  assert.doesNotMatch(current, /EXO Travel/);
  assert.deepEqual(currentTravelerAgreement.sections.slice(1), expectedSections);
  for (const historical of [originalAgreement, revisedAgreement]) {
    const saved = JSON.stringify(historical);
    const parsed = parseAgreementDocument(saved)!;
    assert.equal(canonicalizeAgreement(parsed), saved);
    assert.equal(await hashAgreementDocument(parsed), createHash("sha256").update(saved).digest("hex"));
  }
});

test("builds a concise personalized agreement without an installment schedule", () => {
  const agreement = buildPersonalizedTravelerAgreement({
    travelerName: "Mary Ann Smith",
    departure: "2027-06-01",
    occupancy: "Private room supplement",
    tripPriceCents: 327_400,
  });
  const summary = agreement.sections.find((section) => section.heading === "Trip summary");
  const schedule = agreement.sections.find((section) => section.heading === "Schedule 1 — Individual Payment Schedule");
  assert.ok(summary);
  assert.equal(schedule, undefined);
  assert.match(canonicalizeAgreement(agreement), /Mary Ann Smith/u);
  assert.match(canonicalizeAgreement(agreement), /June 1, 2027/u);
  assert.doesNotMatch(canonicalizeAgreement(agreement), /2027-06-01/u);
  assert.match(canonicalizeAgreement(agreement), /Private room supplement/u);
  assert.match(canonicalizeAgreement(agreement), /\$3,274\.00/u);
  assert.match(canonicalizeAgreement(agreement), /Square’s hosted invoice and payment process/u);
});

test("personalized document hashes change with the traveler terms", async () => {
  const common = {
    departure: "2027-06-01",
    occupancy: "Shared double/twin room",
  };
  const first = buildPersonalizedTravelerAgreement({ ...common, travelerName: "First Traveler", tripPriceCents: 287_500 });
  const second = buildPersonalizedTravelerAgreement({ ...common, travelerName: "Second Traveler", tripPriceCents: 267_500 });
  assert.notEqual(await hashAgreementDocument(first), await hashAgreementDocument(second));
});

 test("new agreement states the standard deposit and two-calendar-month deadline", () => {
  const text = canonicalizeAgreement(currentTravelerAgreement);
  assert.match(text, /standard payment plan is a \$500 nonrefundable reservation deposit per traveler/);
  assert.match(text, /final installment is due two calendar months before departure/);
  assert.doesNotMatch(text, /90 days before departure|within 90 days/);
  assert.equal(originalAgreement.version, "1.0");
  assert.match(JSON.stringify(originalAgreement), /90 days before departure/);
});


test("revised enrollment rules count current deposits and installments without requiring early full payment", () => {
  const agreementText = JSON.stringify(revisedAgreement);
  assert.match(agreementText, /Travelers current on payments 80 days before departure/);
  assert.match(agreementText, /all installments due by the applicable cutoff have cleared/);
  assert.match(agreementText, /no later than 75 days before departure/);
  assert.match(agreementText, /do not need to be prepaid to count toward minimum enrollment/);
  assert.doesNotMatch(agreementText, /fully paid travelers/);
});

test("current agreement has fixed pricing and a four guest minimum", () => {
  const text = canonicalizeAgreement(currentTravelerAgreement);
  assert.match(text, /at least four travelers/);
  assert.match(text, /limited to eight guests/);
  assert.match(text, /price does not change with group size/);
  assert.match(text, /no later than 75 days before departure/);
  assert.doesNotMatch(text, /80 days|2,675|2,605|2,500|enrollment tiers/);
  for (let i = 0; i < revisedAgreement.sections.length; i++) {
    if (![0, 3].includes(i) && !["Included", "Not included"].includes(revisedAgreement.sections[i].heading)) assert.deepEqual(fixedPriceAgreement.sections[i], revisedAgreement.sections[i]);
  }
});

 test("Vietnam visa is included without changing archived agreement terms", () => {
  const included = currentTravelerAgreement.sections.find(s => s.heading === "Included");
  const excluded = currentTravelerAgreement.sections.find(s => s.heading === "Not included");
  assert.match(JSON.stringify(included), /Vietnam visa/);
  assert.doesNotMatch(JSON.stringify(excluded), /fast-track|meet-and-assist|passport, visa/);
  assert.match(JSON.stringify(revisedAgreement), /passport, visa and entry costs/);
});

test("meal-upgrade rider records selected inclusions and price without changing the standard agreement", async () => {
  const input = {travelerName:"Meal Traveler",departure:"2027-06-01",occupancy:"Shared double/twin room",tripPriceCents:300_000};
  const standard=buildPersonalizedTravelerAgreement(input);
  const upgraded=buildPersonalizedTravelerAgreement({...input,allMealsIncluded:true});
  assert.doesNotMatch(canonicalizeAgreement(standard), /Selected upgrade — all tour meals/);
  assert.match(canonicalizeAgreement(upgraded), /already included in the confirmed Trip Price/);
  assert.match(canonicalizeAgreement(upgraded), /replaces the meal limitations in Appendix A/);
  assert.notEqual(await hashAgreementDocument(standard),await hashAgreementDocument(upgraded));
  assert.deepEqual(upgraded.sections.slice(3, -1), expectedSections);
});
