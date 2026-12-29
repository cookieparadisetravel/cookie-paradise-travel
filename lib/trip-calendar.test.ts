import assert from "node:assert/strict";
import test from "node:test";
import { isVietnamDeparture, vietnamDepartures } from "./trip-availability.ts";
import { southernMealUpgradeUsd, tripCalendar, tripInquiry, tripPages, type TripKey } from "./trip-calendar.ts";

const routes = Object.keys(tripPages) as TripKey[];

test("the 2027 calendar retains the seven bookable Southern trips and five other dates", () => {
  assert.equal(tripCalendar.southern[2027], vietnamDepartures);
  assert.equal(tripCalendar.southern[2027].length, 7);
  assert.deepEqual(tripCalendar.northern[2027].map(d => d.departure), ["2027-09-15"]);
  assert.deepEqual(tripCalendar.inDepth[2027].map(d => d.departure),
    ["2027-05-01", "2027-06-12", "2027-07-10", "2027-08-07"]);
});

test("the 2028 schedule includes all 17 departures with the correct itinerary lengths", () => {
  const starts = {
    southern: ["02-22", "03-14", "04-11", "06-06", "06-20", "07-11", "07-25", "08-08", "08-22", "12-27"],
    northern: ["09-20", "10-04"],
    inDepth: ["04-08", "05-06", "06-03", "07-08", "08-05"],
  };
  for (const key of routes) {
    const dates = tripCalendar[key][2028];
    assert.deepEqual(dates.map(d => d.departure), starts[key].map(day => "2028-" + day));
    for (const d of dates) {
      const days = (Date.parse(d.endDate) - Date.parse(d.departure)) / 86400000 + 1;
      assert.equal(days, key === "inDepth" ? 14 : 8);
    }
  }
  assert.equal(tripCalendar.southern[2028][0].dateRange, "February 22–29, 2028");
  assert.equal(tripCalendar.southern[2028].at(-1)?.dateRange, "December 27, 2028–January 3, 2029");
});

test("only the approved 2028 trips have new shared-room rates", () => {
  const { southern, northern, inDepth } = tripCalendar;
  for (const d of southern[2028]) {
    assert.equal(d.inquiryPriceUsd, d.departure === "2028-12-27" ? 3150 : 3025);
  }
  assert.equal(southernMealUpgradeUsd, 125);
  assert.equal(southern[2028][0].inquiryPriceUsd! + southernMealUpgradeUsd, 3150);
  assert.deepEqual(northern[2028].map(d => d.inquiryPriceUsd), [3075, 3075]);
  assert.ok(inDepth[2028].every(d => d.inquiryPriceUsd === undefined));
  assert.ok(routes.every(key => tripCalendar[key][2027].every(d => d.inquiryPriceUsd === undefined)));
});

test("inquiries identify the selected trip and date without enabling checkout for 2028", () => {
  for (const key of routes) {
    for (const d of tripCalendar[key][2028]) {
      assert.equal(isVietnamDeparture(d.departure), false);
      const url = new URL(tripInquiry(key, d, "Test & Co"));
      assert.equal(url.protocol, "mailto:");
      assert.equal(url.searchParams.get("subject"), tripPages[key].title + " — " + d.dateRange);
      const body = url.searchParams.get("body") || "";
      assert.ok(body.includes("availability"));
      assert.equal(body.includes("pricing"), key === "inDepth");
      assert.ok(body.includes("Preferred departure: " + d.dateRange));
      assert.ok(body.includes("Referred by: Test & Co"));
    }
  }
});
