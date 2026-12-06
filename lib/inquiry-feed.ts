import { departureForTiming } from "./trip-availability.ts";
import type { DashboardInquiry } from "../app/admin/inquiries/dashboard-types";
import type { GuideLeadRow } from "./lead-inbox";
import { isActiveInquiryStage, normalizeInquiryStage } from "./inquiry-stage.ts";

import type { SalesProcess } from "./inquiry-sales-types";

export type InquiryFeedEntry =
  | { kind: "booking"; key: string; inquiry: DashboardInquiry; guide?: GuideLeadRow }
  | { kind: "guide"; key: string; guide: GuideLeadRow };

export function buildInquiryFeed(inquiries: DashboardInquiry[], guides: GuideLeadRow[]): InquiryFeedEntry[] {
  const bookings = inquiries.map(inquiry => ({ kind: "booking" as const, key: `booking-${inquiry.id}`, inquiry, guide: undefined as GuideLeadRow | undefined }));
  const byId = new Map(bookings.map(entry => [entry.inquiry.id, entry]));
  const unmatched: InquiryFeedEntry[] = [];
  for (const guide of guides) {
    const match = guide.booking_id === null ? undefined : byId.get(guide.booking_id);
    if (match && match.inquiry.squareEnvironment === "production"
      && match.inquiry.email.trim().toLowerCase() === guide.email.trim().toLowerCase()
      && (isActiveInquiryStage(match.inquiry.status) || guide.status === "closed")) {
      match.guide = guide;
    } else {
      unmatched.push({ kind: "guide", key: `guide-${guide.id}`, guide });
    }
  }
  // Keep one shared row for a couple when both are lead-only records. Bookings remain distinct.
  const guideIds=new Set(unmatched.map(entry=>entry.guide!.id));
  return [...bookings, ...unmatched.filter(entry=>!entry.guide?.couple_primary_id || entry.guide.couple_primary_id===entry.guide.id || !guideIds.has(entry.guide.couple_primary_id))];
}

export const feedName = (entry: InquiryFeedEntry) => entry.kind === "booking" ? entry.inquiry.fullName : entry.guide.first_name;
export const feedCreatedAt = (entry: InquiryFeedEntry) => {
  const created = entry.kind === "booking" ? entry.inquiry.createdAt : entry.guide.created_at;
  return entry.guide?.renewed_at && new Date(entry.guide.renewed_at).getTime() > new Date(created).getTime() ? entry.guide.renewed_at : created;
};
export const feedDeparture = (entry: InquiryFeedEntry) => entry.kind === "booking" ? entry.inquiry.departure : departureForTiming(entry.guide.travel_timing)?.departure ?? "flexible";
export const feedStage = (entry: InquiryFeedEntry) => normalizeInquiryStage(entry.kind === "booking" ? entry.inquiry.status : entry.guide.status);
export const feedIsActive = (entry: InquiryFeedEntry) => entry.kind === "booking" ? isActiveInquiryStage(entry.inquiry.status) : isActiveInquiryStage(entry.guide.status);
export const feedIsNew = (entry: InquiryFeedEntry) => feedStage(entry) === "new";
export const feedIsProductionBooking = (entry: InquiryFeedEntry) => entry.kind === "booking" && entry.inquiry.squareEnvironment === "production";

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
}

export function feedMatchesSearch(entry: InquiryFeedEntry, search: string) {
  const contact = entry.kind === "booking"
    ? [entry.inquiry.fullName, entry.inquiry.email, entry.inquiry.phone, String(entry.inquiry.id), `#${entry.inquiry.id}`,
      ...(entry.inquiry.travelers ?? []).flatMap(traveler => [`${traveler.firstName} ${traveler.lastName}`, traveler.email])] : [];
  const guide = entry.guide ? [entry.guide.partner_name ?? "", entry.guide.partner_email ?? "", entry.guide.partner_phone ?? "", entry.guide.lead_source ?? "", entry.guide.first_name, entry.guide.email, entry.guide.phone, entry.guide.id, entry.guide.city, entry.guide.sources ?? "", entry.guide.campaign ?? "", entry.guide.referral_code ?? ""] : [];
  const terms = searchText(search).split(" ").filter(Boolean);
  const values = [...contact, ...guide].map(searchText);
  const phoneQuery=search.replace(/\D/g, "");
  const phones=[entry.kind==="booking" ? entry.inquiry.phone : "",entry.guide?.phone,entry.guide?.partner_phone].filter(Boolean);
  if (/^[+()\d\s.-]+$/.test(search.trim()) && phoneQuery.length>=7 && phones.some(phone=>phone!.replace(/\D/g, "").includes(phoneQuery))) return true;
  return terms.every(term => values.some(value => value.includes(term)));
}

type PrioritySale = Pick<SalesProcess, "guideId" | "bookingId" | "stage" | "interestLevel" | "consultationBookedAt" | "consultationCompletedAt" | "archivedAt">;

function salesPriority(sale: PrioritySale) {
  if (normalizeInquiryStage(sale.stage) === "booking_in_progress") return 3;
  if (sale.consultationBookedAt && !sale.consultationCompletedAt && isActiveInquiryStage(sale.stage)) return 2;
  return sale.interestLevel === "High" ? 1 : 0;
}

export function prioritizeInquiries(ordered: InquiryFeedEntry[], sales: PrioritySale[]) {
  const guides = new Map<string, number>();
  const bookings = new Map<number, number>();
  for (const sale of sales) {
    if (sale.archivedAt) continue;
    const priority = salesPriority(sale);
    if (sale.guideId) guides.set(sale.guideId, Math.max(priority, guides.get(sale.guideId) ?? 0));
    if (sale.bookingId !== null) bookings.set(sale.bookingId, priority);
  }

  const groups: InquiryFeedEntry[][] = [[], [], [], []];
  for (const entry of ordered) {
    const priority = Math.max(
      feedStage(entry) === "booking_in_progress" ? 3 : 0,
      entry.kind === "booking" ? bookings.get(entry.inquiry.id) ?? 0 : 0,
      guides.get(entry.guide?.id ?? "") ?? 0,
      guides.get(entry.guide?.partner_id ?? "") ?? 0,
    );
    groups[priority].push(entry);
  }
  return groups.reverse().flat();
}

export function filterInquiryFeed(entries: InquiryFeedEntry[], search: string, matchesFilters: (entry: InquiryFeedEntry) => boolean) {
  // Name lookup spans the whole list even when an old attention/stage filter was restored.
  return entries.filter(entry => search.trim() ? feedMatchesSearch(entry, search) : matchesFilters(entry));
}
