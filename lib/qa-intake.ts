import { tripCalendar, tripPages } from "./trip-calendar.ts";
import { leadPhoneMessage, leadPhonePattern } from "./trip-guide.ts";
import { nextQaSession, qaSessions, qaTrips, sessionStart, type QaSession } from "./qa-sessions.ts";
export const southernItineraryPdf = "https://cookieparadisetravel.com/discover-southern-vietnam-itinerary.pdf";
export const winterSouthernItineraryPdf = "https://cookieparadisetravel.com/winter-southern-vietnam-itinerary-all-meals.pdf";
export const northernItineraryPdf = "https://cookieparadisetravel.com/discover-northern-vietnam-itinerary.pdf";
export const northToSouthItineraryPdf = "https://cookieparadisetravel.com/vietnam-north-to-south-14-day-itinerary.pdf";

export const qaIntakeTrips = ["southern", "northern", "inDepth", "pandaw", "undecided"] as const;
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

export const qaSmsConsentText = "Send me one automated text reminder from Cookie Paradise Travel Company about this Q&A. Message and data rates may apply. Reply STOP to opt out.";
export const qaNewsletterConsentText = "Also send me occasional Vietnam travel news and future trips by email. Unsubscribe anytime.";

export const qaTripChoices: { id: QaIntakeTrip; label: string }[] = [
  { id: "southern", label: "Discover Southern Vietnam" },
  { id: "northern", label: "Discover Northern Vietnam" },
  { id: "inDepth", label: "Vietnam North to South (14 days)" },
  { id: "pandaw", label: "Pandaw river cruises" },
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
  if (trip === "undecided" || trip === "pandaw") return [];
  return [...tripCalendar[trip][2027], ...tripCalendar[trip][2028]].map(item => ({
    value: item.departure,
    label: item.dateRange,
  }));
}

export function timingLabel(trip: string, timing: string) {
  if (timing === "later") return "2029 or later";
  if (!timing || timing === "not_sure") return "Flexible / still deciding";
  if (trip === "southern" || trip === "northern" || trip === "inDepth") {
    const match = departuresForTrip(trip).find(item => item.value === timing);
    if (match) return match.label;
  }
  return timing;
}

function isWinterSouthernDeparture(timing: string, pagePath: string) {
  return pagePath === "/winter-vietnam" || pagePath === "/give-vietnam" || timing === "2027-12-27" || timing === "2028-12-27" || timing === "december_2027";
}

export function itineraryPdfForTrip(trip: string, pagePath = "", timing = "") {
  if (trip === "pandaw") return undefined;
  if (trip === "northern") {
    return { href: northernItineraryPdf, label: "Open the Discover Northern Vietnam itinerary (PDF)" };
  }
  if (trip === "inDepth") {
    return { href: northToSouthItineraryPdf, label: "Open the 14-day North to South itinerary (PDF)" };
  }
  if (isWinterSouthernDeparture(timing, pagePath) && (trip === "southern" || trip === "undecided")) {
    return { href: winterSouthernItineraryPdf, label: "Open the winter Southern Vietnam itinerary (PDF)" };
  }
  return { href: southernItineraryPdf, label: "Open the Discover Southern Vietnam itinerary (PDF)" };
}

export function sessionForIntake(trip: QaIntakeTrip, sessionDate?: string, now = new Date()): QaSession | undefined {
  if (trip === "pandaw") return undefined;
  if (sessionDate) {
    const exact = qaSessions.find(session => session.date === sessionDate && (trip === "undecided" || session.trip === trip));
    if (exact) return exact;
  }
  if (trip === "undecided") return nextQaSession(now);
  return nextQaSession(now, trip);
}

export function reminderDueAt(session: QaSession) {
  return new Date(sessionStart(session).getTime() - 60 * 60_000);
}

export function firstNameFromFullName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName.trim();
}

export function qaTextNumber(phone: string) {
  const raw = phone.trim();
  if (!isValidOptionalPhone(raw) || (raw.startsWith("+") && !raw.startsWith("+1"))) return "";
  const digits = raw.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) ? "+1" + digits : "";
}

export function isValidOptionalPhone(phone: string) {
  if (!phone.trim()) return true;
  return new RegExp(`^(?:${leadPhonePattern})$`).test(phone.trim());
}

export { leadPhoneMessage, qaTrips, tripPages };
