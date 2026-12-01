import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/owner-auth";
import { loadInquiryDashboardData } from "./dashboard-data";
import { InquiryDashboardClient } from "./inquiry-dashboard-client";
import { loadSalesProcesses } from "@/lib/inquiry-sales";
import { loadLeadInbox } from "@/lib/lead-inbox";

export const dynamic = "force-dynamic";
export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function InquiryDashboard({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const owner = await requireOwner("/admin/inquiries");
  if (!owner) notFound();
  const [{ acceptanceDate, inquiries, squareMode }, { leads }, salesProcesses] = await Promise.all([
    loadInquiryDashboardData(), loadLeadInbox(null), loadSalesProcesses(),
  ]);
  const { q } = await searchParams;
  const submittedSearch = typeof q === "string" ? q.slice(0, 200) : "";
  const initialSearch = submittedSearch.trim() ? submittedSearch : undefined;

  return (
    <InquiryDashboardClient
      key={initialSearch ?? "inquiries"}
      initialSearch={initialSearch}
      acceptanceDate={acceptanceDate}
      inquiries={inquiries}
      ownerEmail={owner.email}
      squareMode={squareMode}
      guideRequests={leads}
      salesProcesses={salesProcesses}
    />
  );
}
