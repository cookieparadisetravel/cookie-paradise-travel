import type { DashboardInquiry } from "../app/admin/inquiries/dashboard-types";

export async function confirmedBookings(inquiries: DashboardInquiry[], checkDeposit: (invoiceId: string) => Promise<boolean>) {
  const signed = inquiries.filter(inquiry => inquiry.squareEnvironment === "production" && inquiry.partySize > 0 && inquiry.agreementReady && inquiry.squareDepositInvoiceId);
  let verificationUnavailable = false;
  const decisions = await Promise.all(signed.map(async inquiry => {
    if (inquiry.squareDepositInvoiceStatus === "paid") return true;
    if (inquiry.squareDepositInvoiceStatus !== "partially_paid") return false;
    try {
      if (inquiry.paymentEnvironmentError) throw new Error("Payment environment unavailable");
      return await checkDeposit(inquiry.squareDepositInvoiceId!);
    } catch {
      verificationUnavailable = true;
      return false;
    }
  }));
  const confirmed = signed.filter((_, index) => decisions[index]);
  return { confirmed, verificationUnavailable };
}
