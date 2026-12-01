import { loadPreparationStatuses } from "@/lib/booking-preparation-storage";
import { preparationProgress, type PreparationStatusRow } from "@/lib/booking-preparation";
import { ensureBookingMealsStorage } from "@/lib/booking-meals";
import { bookingMealPreferences } from "@/db/schema";
import { env } from "cloudflare:workers";
import { desc, eq, inArray, sql } from "drizzle-orm";
import {
  agreementInvitations,
  bookingRequests,
  paymentPreferenceInvitations,
  travelerListInvitations,
  travelers,
} from "@/db/schema";
import { getDb } from "@/db";
import { getAgreementReadiness } from "@/lib/agreement-readiness";
import { todayInIndiana } from "@/lib/payment-schedule";
import { currentTravelerAgreement } from "@/lib/traveler-agreement";
import { getSquareBookingEnvironmentError } from "@/lib/square-config";
import type {
  AgreementInvitationDelivery,
  DashboardInquiry,
  DashboardTraveler,
  SquareMode,
} from "./dashboard-types";

export async function loadInquiryDashboardData(inquiryId?: number) {
  const db = getDb();
  await ensureBookingMealsStorage();
  const mealRows = await db.select().from(bookingMealPreferences).where(inquiryId === undefined ? undefined : eq(bookingMealPreferences.bookingRequestId, inquiryId));
  const mealChoices = new Map(mealRows.map(row => [row.bookingRequestId, row.allMealsIncluded]));
  const inquiryFilter = inquiryId === undefined ? undefined : eq(bookingRequests.id, inquiryId);
  const travelerFilter = inquiryId === undefined ? undefined : eq(travelers.bookingRequestId, inquiryId);
  const agreementInvitationFilter = inquiryId === undefined ? undefined : inArray(
    agreementInvitations.travelerId,
    db.select({ id: travelers.id }).from(travelers).where(eq(travelers.bookingRequestId, inquiryId)),
  );
  const [inquiryRows, travelerRows, agreementInvitationRows, travelerListRows, paymentChoiceRows] = await Promise.all([
    db.select().from(bookingRequests).where(inquiryFilter).orderBy(desc(bookingRequests.createdAt)),
    db.select().from(travelers).where(travelerFilter).orderBy(travelers.createdAt),
    // The dashboard only needs delivery metadata, not stored agreement documents or tokens.
    db.select({
      travelerId: agreementInvitations.travelerId,
      agreementVersion: agreementInvitations.agreementVersion,
      hasAgreementDocument: sql<number>`length(${agreementInvitations.agreementDocumentJson}) > 0`,
      invitationEmailSentAt: agreementInvitations.invitationEmailSentAt,
      recipientEmail: agreementInvitations.recipientEmail,
      expiresAt: agreementInvitations.expiresAt,
      revokedAt: agreementInvitations.revokedAt,
      acceptedAt: agreementInvitations.acceptedAt,
    }).from(agreementInvitations).where(agreementInvitationFilter).orderBy(desc(agreementInvitations.createdAt)),
    db.select().from(travelerListInvitations)
      .where(inquiryId === undefined ? undefined : eq(travelerListInvitations.bookingRequestId, inquiryId))
      .orderBy(desc(travelerListInvitations.createdAt)),
    db.select().from(paymentPreferenceInvitations)
      .where(inquiryId === undefined ? undefined : eq(paymentPreferenceInvitations.bookingRequestId, inquiryId))
      .orderBy(desc(paymentPreferenceInvitations.createdAt)),
  ]);

  const preparationRows = await loadPreparationStatuses(inquiryId);
  const preparationByInquiry = new Map<number, PreparationStatusRow[]>();
  for (const row of preparationRows) {
    const rows = preparationByInquiry.get(row.booking_id) ?? [];
    rows.push(row);
    preparationByInquiry.set(row.booking_id, rows);
  }

  const travelersByInquiry = new Map<number, DashboardTraveler[]>();
  for (const traveler of travelerRows) {
    const existing = travelersByInquiry.get(traveler.bookingRequestId) ?? [];
    existing.push(traveler);
    travelersByInquiry.set(traveler.bookingRequestId, existing);
  }

  const latestAgreementInvitationByTraveler = new Map<number, AgreementInvitationDelivery>();
  for (const invitation of agreementInvitationRows) {
    if (latestAgreementInvitationByTraveler.has(invitation.travelerId)) continue;
    if ((invitation.agreementVersion !== currentTravelerAgreement.version && !(invitation.agreementVersion === "1.0" && invitation.acceptedAt)) || !invitation.hasAgreementDocument) continue;
    if (!invitation.invitationEmailSentAt || !invitation.recipientEmail) continue;
    latestAgreementInvitationByTraveler.set(invitation.travelerId, {
      email: invitation.recipientEmail,
      sentAt: invitation.invitationEmailSentAt,
      expiresAt: invitation.expiresAt,
      revokedAt: invitation.revokedAt,
      acceptedAt: invitation.acceptedAt,
    });
  }

  const latestTravelerListByInquiry = new Map<number, (typeof travelerListRows)[number]>();
  for (const invitation of travelerListRows) {
    if (!latestTravelerListByInquiry.has(invitation.bookingRequestId)) {
      latestTravelerListByInquiry.set(invitation.bookingRequestId, invitation);
    }
  }

  const latestPaymentChoiceByInquiry = new Map<number, (typeof paymentChoiceRows)[number]>();
  for (const invitation of paymentChoiceRows) {
    if (!latestPaymentChoiceByInquiry.has(invitation.bookingRequestId)) {
      latestPaymentChoiceByInquiry.set(invitation.bookingRequestId, invitation);
    }
  }

  const agreementReadinessEntries = await Promise.all(inquiryRows.map(async (inquiry) => [
    inquiry.id,
    await getAgreementReadiness(inquiry.id, inquiry.partySize),
  ] as const));
  const agreementReadinessByInquiry = new Map(agreementReadinessEntries);
  // This forced-dynamic server request snapshots the recovery cutoff once.
  const requestTime = Date.now();
  const staleSquareClaimBefore = requestTime - 5 * 60_000;
  const staleAutopayClaimBefore = requestTime - 10 * 60_000;

  const inquiries: DashboardInquiry[] = inquiryRows.map((inquiry) => {
    const inquiryTravelers = travelersByInquiry.get(inquiry.id) ?? [];
    const agreementReadiness = agreementReadinessByInquiry.get(inquiry.id);
    if (!agreementReadiness) throw new Error(`Agreement readiness is unavailable for inquiry ${inquiry.id}.`);
    const agreementInvitationDeliveries: Record<number, AgreementInvitationDelivery> = {};
    for (const traveler of inquiryTravelers) {
      const delivery = latestAgreementInvitationByTraveler.get(traveler.id);
      if (delivery) agreementInvitationDeliveries[traveler.id] = delivery;
    }
    const travelerListInvitation = latestTravelerListByInquiry.get(inquiry.id);
    const paymentChoiceInvitation = latestPaymentChoiceByInquiry.get(inquiry.id);
    const claimedAtTime = inquiry.squareDepositClaimedAt ? Date.parse(inquiry.squareDepositClaimedAt) : NaN;
    const autopayClaimedAtTime = inquiry.installmentAutopayClaimedAt
      ? Date.parse(inquiry.installmentAutopayClaimedAt)
      : NaN;

    return {
      ...inquiry,
      allMealsIncluded: mealChoices.get(inquiry.id) ?? false,
      paymentEnvironmentError: getSquareBookingEnvironmentError(
        inquiry.squareEnvironment,
        env as unknown as Record<string, string | undefined>,
      ),
      companyAcceptanceDate: inquiry.companyAcceptedAt
        ? todayInIndiana(new Date(inquiry.companyAcceptedAt))
        : todayInIndiana(),
      travelers: inquiryTravelers,
      preparation: preparationProgress(preparationByInquiry.get(inquiry.id) ?? [], inquiry.partySize),
      agreementActive: agreementReadiness.agreementActive,
      agreementReady: agreementReadiness.readyForInvoice,
      agreementReadinessMessage: agreementReadiness.message,
      acceptedTravelerIds: agreementReadiness.acceptedTravelerIds,
      agreementInvitationDeliveries,
      latestTravelerListLinkCreatedAt: travelerListInvitation?.createdAt ?? null,
      latestTravelerListCompletedAt: travelerListInvitation?.completedAt ?? null,
      latestPaymentChoiceLinkCreatedAt: paymentChoiceInvitation?.createdAt ?? null,
      latestPaymentChoiceCompletedAt: paymentChoiceInvitation?.completedAt ?? null,
      latestPaymentChoiceInvitation: paymentChoiceInvitation ? {
        id: paymentChoiceInvitation.id,
        createdAt: paymentChoiceInvitation.createdAt,
        expiresAt: paymentChoiceInvitation.expiresAt,
        completedAt: paymentChoiceInvitation.completedAt,
        revokedAt: paymentChoiceInvitation.revokedAt,
        usable: !getSquareBookingEnvironmentError(inquiry.squareEnvironment, env as unknown as Record<string, string | undefined>)
          && !paymentChoiceInvitation.completedAt
          && !paymentChoiceInvitation.revokedAt
          && Date.parse(paymentChoiceInvitation.expiresAt) > requestTime,
      } : null,
      squareDepositClaimIsStale: inquiry.squareDepositInvoiceStatus === "creating"
        && (!Number.isFinite(claimedAtTime) || claimedAtTime <= staleSquareClaimBefore),
      installmentAutopayClaimIsStale:
        (inquiry.installmentAutopayStatus === "authorization_sending"
          || inquiry.installmentAutopayStatus === "activating"
          || (inquiry.installmentAutopayStatus === "error"
            && inquiry.installmentAutopayError === "The optional automatic-installment authorization email could not be sent."))
        && (!Number.isFinite(autopayClaimedAtTime) || autopayClaimedAtTime <= staleAutopayClaimBefore),
    };
  });

  const runtime = env as unknown as { SQUARE_ENV?: string };
  const squareMode: SquareMode = runtime.SQUARE_ENV === "production" ? "production" : "sandbox";

  return {
    acceptanceDate: todayInIndiana(),
    inquiries,
    squareMode,
  };
}
