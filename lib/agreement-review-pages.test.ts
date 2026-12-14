import assert from "node:assert/strict";
import test from "node:test";
import { buildPersonalizedTravelerAgreement } from "./traveler-agreement.ts";
import { reviewPages } from "../app/traveler-agreement/[token]/review-pages.ts";

for (const allMealsIncluded of [true, false]) {
  test(`Signing pages preserve every summary item and legal block in order (upgrade: ${allMealsIncluded})`, () => {
    const document = buildPersonalizedTravelerAgreement({
      travelerName: "Sample Traveler", occupancy: "Double", departure: "2027-06-01",
      tripPriceCents: allMealsIncluded ? 300000 : 287500, allMealsIncluded,
    });
    const pages = reviewPages(document);
    assert.deepEqual(pages.flatMap(p => p.summary ?? []), document.executiveSummary?.items);
    const blocks = (sections: typeof document.sections) =>
      sections.flatMap(s => s.blocks.map(block => [s.heading, s.level, block]));
    assert.deepEqual(pages.flatMap(p => blocks(p.sections)), blocks(document.sections));
    assert.ok(pages.every(p => p.summary?.length || p.sections.some(s => s.blocks.length)));
    assert.ok(pages.some(p => p.sections.some(s => s.heading === "Traveler cancellation and refunds")));
    assert.deepEqual([...new Set(pages.map(p => p.stage))], ["Overview", "Booking", "Responsibilities", "Appendices"]);
  });
}

test("Older snapshots without a summary retain unfamiliar headings", () => {
  const sections = [{ heading: "Custom terms", level: 1 as const, blocks: [
    { type: "paragraph" as const, segments: [{ text: "Custom clause", strong: true }] },
  ] }];
  const pages = reviewPages({ title: "Agreement", version: "1", effectiveDate: "2026", sections });
  assert.deepEqual(pages.flatMap(p => p.sections), sections);
});
