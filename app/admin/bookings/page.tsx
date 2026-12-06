import { confirmedBookings } from "@/lib/confirmed-bookings";
import { hasCompletedSquareDeposit } from "@/lib/square";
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
  const {confirmed, verificationUnavailable} = await confirmedBookings(inquiries, hasCompletedSquareDeposit);
  const ids = new Set(confirmed.map(inquiry => inquiry.id));
  const { q } = await searchParams;
  const initialSearch = typeof q === "string" ? q.slice(0, 200) : undefined;
  return <>{verificationUnavailable && <p role="status" className="p-4">Some deposit records could not be verified. Refresh Bookings to check again.</p>}<InquiryDashboardClient key={initialSearch ?? "bookings"} bookingsOnly initialSearch={initialSearch}
    acceptanceDate={acceptanceDate} inquiries={confirmed} ownerEmail={owner.email}
    squareMode={squareMode} guideRequests={leads.filter(lead => lead.booking_id !== null && ids.has(lead.booking_id))} salesProcesses={salesProcesses.filter(sale => sale.bookingId !== null && ids.has(sale.bookingId))} /></>;
}
