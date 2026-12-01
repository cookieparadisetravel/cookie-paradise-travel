import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/owner-auth";
import { loadSalesProcesses } from "@/lib/inquiry-sales";
import { loadLeadInbox } from "@/lib/lead-inbox";
import { loadInquiryDashboardData } from "../inquiries/dashboard-data";
import { InquiryDashboardClient } from "../inquiries/inquiry-dashboard-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bookings | Cookie Paradise Travel", robots: { index: false, follow: false } };

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const owner = await requireOwner("/admin/bookings");
  if (!owner) notFound();
  const [{ acceptanceDate, inquiries, squareMode }, { leads }, salesProcesses] = await Promise.all([
    loadInquiryDashboardData(), loadLeadInbox(null), loadSalesProcesses(),
  ]);
  const { q } = await searchParams;
  const submittedSearch = typeof q === "string" ? q.slice(0, 200) : "";
  const initialSearch = submittedSearch.trim() ? submittedSearch : undefined;
  return <InquiryDashboardClient key={initialSearch ?? "bookings"} bookingsOnly initialSearch={initialSearch}
    acceptanceDate={acceptanceDate} inquiries={inquiries} ownerEmail={owner.email}
    squareMode={squareMode} guideRequests={leads} salesProcesses={salesProcesses} />;
}
