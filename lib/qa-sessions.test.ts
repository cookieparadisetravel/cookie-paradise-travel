import assert from "node:assert/strict";
import test from "node:test";
import {
  formatQaTimeRange,
  googleCalendarUrl,
  nextQaSession,
  qaSessions,
  qaTrips,
  sessionEnd,
  sessionStart,
  upcomingQaSessions,
  zonedLocalToUtc,
  type QaTripId,
} from "./qa-sessions.ts";

const trips = Object.keys(qaTrips) as QaTripId[];

test("the 2027 schedule lists one monthly session for each itinerary", () => {
  assert.equal(qaSessions.length, 36);
  for (const trip of trips) {
    assert.equal(qaSessions.filter(session => session.trip === trip).length, 12);
  }
  assert.equal(new Set(qaSessions.map(session => session.meetUrl)).size, 36);
  assert.ok(qaSessions.every(session => session.meetUrl.startsWith("https://meet.google.com/")));
});

test("evening sessions use America/Indianapolis and the listed 8 PM exceptions", () => {
  const january = qaSessions.find(session => session.date === "2027-01-14")!;
  assert.equal(january.startHour, 19);
  assert.equal(sessionStart(january).toISOString(), "2027-01-15T00:00:00.000Z");
  assert.equal(sessionEnd(january).toISOString(), "2027-01-15T00:45:00.000Z");
  assert.equal(formatQaTimeRange(january), "7:00 PM–7:45 PM ET");

  const mayLate = qaSessions.find(session => session.date === "2027-05-27")!;
  assert.equal(mayLate.trip, "inDepth");
  assert.equal(mayLate.startHour, 20);
  assert.equal(sessionStart(mayLate).toISOString(), "2027-05-28T00:00:00.000Z");
  assert.equal(formatQaTimeRange(mayLate), "8:00 PM–8:45 PM ET");

  assert.equal(zonedLocalToUtc("2027-03-13", 19, 0).toISOString(), "2027-03-14T00:00:00.000Z");
  assert.equal(zonedLocalToUtc("2027-03-14", 19, 0).toISOString(), "2027-03-14T23:00:00.000Z");
});

test("weekday notes in the source schedule match the stored dates", () => {
  const weekday = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`));
  assert.equal(weekday("2027-06-09"), "Wed");
  assert.equal(weekday("2027-07-21"), "Wed");
  assert.equal(qaSessions.find(session => session.date === "2027-06-09")?.trip, "southern");
  assert.equal(qaSessions.find(session => session.date === "2027-07-21")?.trip, "northern");
});

test("sessions stay listed through the 45-minute window and then drop off", () => {
  const before = new Date("2027-01-14T23:50:00.000Z");
  const during = new Date("2027-01-15T00:20:00.000Z");
  const after = new Date("2027-01-15T00:45:00.000Z");

  assert.equal(nextQaSession(before, "southern")?.date, "2027-01-14");
  assert.equal(nextQaSession(during, "southern")?.date, "2027-01-14");
  assert.equal(nextQaSession(after, "southern")?.date, "2027-02-04");
  assert.deepEqual(upcomingQaSessions(after, "southern", 3).map(session => session.date), [
    "2027-02-04",
    "2027-03-04",
    "2027-04-01",
  ]);
  assert.equal(upcomingQaSessions(new Date("2027-12-17T02:00:00.000Z")).length, 0);
});

test("Google Calendar links include the Meet join URL, title and session window", () => {
  const session = qaSessions[0];
  const url = new URL(googleCalendarUrl(session));
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("action"), "TEMPLATE");
  assert.equal(url.searchParams.get("text"), "Free Q&A: Discover Southern Vietnam");
  assert.equal(url.searchParams.get("dates"), "20270115T000000Z/20270115T004500Z");
  assert.equal(url.searchParams.get("location"), session.meetUrl);
  assert.match(url.searchParams.get("details") ?? "", /https:\/\/meet\.google\.com\/spa-zvom-yco/);
  assert.match(url.searchParams.get("details") ?? "", /Cookie Paradise Travel Company/);
});
