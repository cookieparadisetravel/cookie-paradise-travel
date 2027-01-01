import { tripCalendar, tripPages, type TripKey } from "./trip-calendar.ts";
import { leadPhoneMessage, leadPhonePattern } from "./trip-guide.ts";
import { nextQaSession, qaSessions, qaTrips, sessionStart, type QaSession, type QaTripId } from "./qa-sessions.ts";
import { retireeGuideUrl, tripGuideUrl } from "./trip-guide.ts";

export const qaIntakeTrips = ["southern", "northern", "inDepth", "undecided"] as const;
export type QaIntakeTrip = typeof qaIntakeTrips[number];

export const qaInterestOptions = [
  "Food",
  "Nature and walking",
  "History and culture",
  "Local villages and crafts",
  "Family roots",
  "Still exploring",
] as const;
export type QaInterest = typeof qaInterestOptions[number];

export const qaPartySizes = ["just_me", "2", "3", "4-8", "9+"] as const;
export type QaPartySize = typeof qaPartySizes[number];

export const qaSmsConsentText = "Text me Q&A reminders and follow-ups about this trip at the number above. I agree to receive automated texts from Cookie Paradise Travel Company. Consent is not a condition of any purchase. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help.";
export const qaNewsletterConsentText = "Also send me occasional Vietnam travel news and future trips by email. Unsubscribe anytime.";
export const qaSubmitNotice = "By clicking “Send my details,” you ask Cookie Paradise Travel Company to email the trip details and a Q&A reminder.";

export const qaTripChoices: { id: QaIntakeTrip; label: string }[] = [
  { id: "southern", label: "Discover Southern Vietnam" },
  { id: "northern", label: "Discover Northern Vietnam" },
  { id: "inDepth", label: "Vietnam North to South (14 days)" },
  { id: "undecided", label: "Help me choose" },
];

export const qaPartyChoices: { id: QaPartySize; label: string }[] = [
  { id: "just_me", label: "Just me" },
  { id: "2", label: "2" },
  { id: "3", label: "3" },
  { id: "4-8", label: "4–8" },
  { id: "9+", label: "9+" },
];

export function qaTripLabel(trip: string) {
  return qaTripChoices.find(choice => choice.id === trip)?.label ?? trip;
}

export function qaPartyLabel(value: string) {
  return qaPartyChoices.find(choice => choice.id === value)?.label ?? value;
}

export function departuresForTrip(trip: QaIntakeTrip) {
  if (trip === "undecided") return [];
  const key = trip as TripKey;
  return [...tripCalendar[key][2027], ...tripCalendar[key][2028]].map(item => ({
    value: item.departure,
    label: item.dateRange,
  }));
}

export function timingLabel(trip: string, timing: string) {
  if (!timing || timing === "not_sure") return "Flexible / still deciding";
  if (trip === "southern" || trip === "northern" || trip === "inDepth") {
    const match = departuresForTrip(trip).find(item => item.value === timing);
    if (match) return match.label;
  }
  return timing;
}

export function itineraryPdfForTrip(trip: string, pagePath = "") {
  if (pagePath === "/winter-vietnam" || pagePath === "/give-vietnam") {
    return { href: retireeGuideUrl, label: "Open the December itinerary and pricing (PDF)" };
  }
  if (trip === "southern") {
    return { href: tripGuideUrl, label: "Open the 2027 itinerary and pricing (PDF)" };
  }
  return null;
}

export function sessionForIntake(trip: QaIntakeTrip, sessionDate?: string, now = new Date()): QaSession | undefined {
  if (sessionDate) {
    const exact = qaSessions.find(session => session.date === sessionDate && (trip === "undecided" || session.trip === trip));
    if (exact) return exact;
  }
  if (trip === "undecided") return nextQaSession(now);
  return nextQaSession(now, trip as QaTripId);
}

export function reminderDueAt(session: QaSession) {
  return new Date(sessionStart(session).getTime() - 60 * 60_000);
}

export function firstNameFromFullName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

export function isValidOptionalPhone(phone: string) {
  if (!phone.trim()) return true;
  return new RegExp(`^(?:${leadPhonePattern})$`).test(phone.trim());
}

export { leadPhoneMessage, qaTrips, tripPages };
