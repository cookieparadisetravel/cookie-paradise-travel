import assert from "node:assert/strict";
import test from "node:test";
import { confirmedBookings } from "./confirmed-bookings.ts";
import type { DashboardInquiry } from "../app/admin/inquiries/dashboard-types";
test("Bookings requires signatures and a verified deposit regardless of sales stage", async () => {
  const row = (id: number, changes: Partial<DashboardInquiry> = {}) => ({
    id, partySize: 1, squareEnvironment: "production", agreementReady: true, status: "booking_in_progress",
    squareDepositInvoiceId: String(id), squareDepositInvoiceStatus: "paid", ...changes,
  }) as DashboardInquiry;
  const rows = [row(1), row(2, {agreementReady:false}), row(3, {squareEnvironment:"sandbox"}),
    row(4, {squareDepositInvoiceStatus:"unpaid", status:"reserved"}),
    ...[5,6,7].map(id => row(id, {squareDepositInvoiceStatus:"partially_paid"}))];
  const {confirmed, verificationUnavailable} = await confirmedBookings(rows, async id => {
    if (id === "7") throw new Error("Service unavailable");
    return id === "5";
  });
  assert.deepEqual(confirmed.map(inquiry => inquiry.id), [1,5]);
  assert.equal(verificationUnavailable, true);
});
