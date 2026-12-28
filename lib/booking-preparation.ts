import { z } from "zod";
import { travelDisclosures } from "./travel-disclosures.ts";

export const flightStatusLabels = {
  not_started: "Not started",
  researching: "Comparing flights",
  booked: "Flights booked · review needed",
  confirmed: "Arrival and return checked",
} as const;
export type FlightStatus = keyof typeof flightStatusLabels;
export const flightUpdateSchema = z.object({
  travelerId: z.number().int().positive(),
  status: z.enum(["not_started", "researching", "booked", "confirmed"]),
  arrivalDetails: z.string().trim().max(2000),
  departureDetails: z.string().trim().max(2000),
  notes: z.string().trim().max(2000),
  version: z.number().int().min(0),
}).strict().refine(v => v.status !== "confirmed" || (!!v.arrivalDetails && !!v.departureDetails), {
  message: "Record both arrival and return details before marking flights checked.",
});

export type PreparationStatusRow = { booking_id: number; traveler_id: number; visa_status: string | null; flight_status: string | null };
export type PreparationProgress = { state: "complete" | "pending" | "error"; detail: string };
export function preparationProgress(rows: PreparationStatusRow[], partySize: number) {
  const count = rows.length;
  const visaCount = rows.filter(row => row.visa_status === "approved").length;
  const flightCount = rows.filter(row => row.flight_status === "confirmed").length;
  const mismatch = count > partySize;
  const complete = (n: number) => partySize > 0 && count === partySize && n === partySize;
  const visaPending = rows.some(row => row.visa_status === "submitted") ? "Application awaiting approval."
    : rows.some(row => row.visa_status === "received") ? "Information received; prepare the application."
    : "Request or review traveler information in the secure visa section.";
  const flightPending = rows.some(row => row.flight_status === "booked") ? "Review booked arrival and return flights."
    : rows.some(row => row.flight_status === "researching") ? "Flight planning in progress."
    : "Arrange flights and record arrival and return details.";
  return {
    visa: { state: mismatch ? "error" : complete(visaCount) ? "complete" : "pending", detail: mismatch ? "Resolve the traveler-count mismatch first." : `${visaCount}/${partySize} e-visas approved.${complete(visaCount) ? "" : ` ${visaPending}`}` } as PreparationProgress,
    flights: { state: mismatch ? "error" : complete(flightCount) ? "complete" : "pending", detail: mismatch ? "Resolve the traveler-count mismatch first." : `${flightCount}/${partySize} flight itineraries checked.${complete(flightCount) ? "" : ` ${flightPending}`}` } as PreparationProgress,
  };
}

export const preparationChecklist = [
  { title: "Documents & e-visa", items: [
    "Check your passport's validity and entry requirements with Trung before travel.",
    "Coordinate your Vietnam e-visa with Trung. If he is applying for you, wait for his secure information request; do not send passport photos by ordinary email or submit a duplicate application.",
    "Once approved, check the name, passport number, entry dates and entry point on your e-visa. Keep a printed copy and an offline copy with your travel documents.",
  ] },
  { title: "Flights & arrival", items: [
    "Confirm your arrival and departure airports and dates with Trung before buying international flights. Include any early arrival or extension plans.",
    "Send your confirmed flight itinerary to Trung so arrival arrangements can be coordinated. Check that your ticket name matches your passport.",
    "Review baggage allowances, connection times and airline check-in instructions. Save your final transfer and meeting details offline.",
  ] },
  { title: "Before you leave", items: [
    "Review your travel insurance cover and save the policy and emergency assistance contact.",
    "Ask your healthcare professional about your travel plans, prescriptions and any recommended precautions. Check the rules for bringing your medicines into Vietnam.",
    "Arrange phone service or roaming, check your payment cards for overseas use, and share your itinerary and emergency contacts with someone at home.",
  ] },
  { title: "Pack for comfort", items: [
    "Comfortable walking shoes, light layers, modest clothing for religious sites, sun protection and a compact rain jacket or umbrella.",
    "Your regular medicines in their original packaging, essential documents and a change of clothes in your carry-on.",
    "Phone charger and a suitable travel adapter. Check airline rules for batteries, liquids and other restricted items before packing.",
    "For the long flight: an eye mask, a comfortable neck pillow and earplugs, if you find them helpful. Use what you already own; there is no need to buy anything special.",
  ] },
] as const;

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function buildPreparationEmail(input: { firstName: string; departure: string }) {
  const greeting = `Hi ${input.firstName.trim() || "traveler"},`;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.departure) && Number.isFinite(Date.parse(input.departure))
    ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(input.departure + "T12:00:00Z")) : null;
  const intro = `Here is a checklist to help you get ready for your Vietnam trip${date ? ` beginning ${date}` : ""}. Take it one step at a time, and reply whenever you have a question.`;
  const contact = `I'm here to help with the details. Reply to this email or call me at ${travelDisclosures.phone}.`;
  return {
    subject: "Your Vietnam travel preparation checklist",
    text: [greeting, intro, ...preparationChecklist.map(section => `${section.title}\n${section.items.map(item => `☐ ${item}`).join("\n\n")}`), contact, "Trung\nCookie Paradise Travel Company"].join("\n\n"),
    html: `<p style="text-align:center"><img src="https://cookieparadisetravel.com/cookie-paradise-travel-logo.png" alt="Cookie Paradise Travel Company" width="180" style="display:block;margin:0 auto;width:180px;max-width:100%;height:auto"></p><p>${escape(greeting)}</p><h1 style="font-size:26px;color:#000000">Getting ready for Vietnam</h1><p>${escape(intro)}</p>${preparationChecklist.map(section => `<h2 style="margin-top:26px;font-size:20px;color:#000000">${section.title}</h2><ul style="padding-left:22px">${section.items.map(item => `<li style="margin-bottom:12px;color:#000000">${escape(item)}</li>`).join("")}</ul>`).join("")}<p>${escape(contact)}</p><p>Trung<br>Cookie Paradise Travel Company</p>`,
  };
}
