import type { PreparationProgress } from "@/lib/booking-preparation";

export type DashboardTraveler = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  travelerType: string;
  dateOfBirth: string | null;
  guardianLegalName: string | null;
  guardianRelationship: string | null;
  confirmedTripPriceCents: number | null;
  confirmedOccupancy: string | null;
};

export type AgreementInvitationDelivery = {
  email: string;
  sentAt: string;
  expiresAt: string;
  revokedAt: string | null;
  acceptedAt: string | null;
};

export type GeneratedInvitationDraft = {
  invitationUrl: string;
  primaryContactName: string;
  primaryContactEmail: string;
};

export type PaymentPreferenceGeneratedDraft = GeneratedInvitationDraft & {
  invitationId: number;
  createdAt: string;
  expiresAt: string;
};

export type PaymentPreferenceInvitationState = {
  id: number;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
  revokedAt: string | null;
  usable: boolean;
};

export type DashboardInquiry = {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  departure: string;
  roomPreference: string;
  allMealsIncluded?: boolean;
  partySize: number;
  notes: string;
  referralCode: string | null;
  status: string;
  createdAt: string;
  contactConsent: boolean;
  contactConsentedAt: string | null;
  sellerOfTravelStateResident: boolean;
  residenceState: string | null;
  marketingConsent: boolean;
  marketingConsentedAt: string | null;
  mailerLiteStatus: string;
  ownerNotificationStatus: string;
  bookingIntent: string | null;
  automatedBookingStatus: string;
  automatedBookingError: string | null;
  automatedBookingUpdatedAt: string | null;
  confirmedBookingTotalCents: number | null;
  paymentPreference: string | null;
  paymentPreferenceSelectedAt: string | null;
  installmentAutopayAuthorized: boolean;
  installmentAutopayAuthorizedAt: string | null;
  installmentAutopayPayerName: string | null;
  installmentAutopayStatus: string;
  installmentAutopayClaimedAt: string | null;
  installmentAutopayCardBrand: string | null;
  installmentAutopayCardLast4: string | null;
  installmentAutopayError: string | null;
  squareDepositInvoiceId: string | null;
  squareEnvironment: SquareMode;
  paymentEnvironmentError: string | null;
  squareDepositInvoiceStatus: string;
  squareDepositInvoiceUrl: string | null;
  squareDepositCreatedAt: string | null;
  squareDepositClaimIsStale: boolean;
  installmentAutopayClaimIsStale: boolean;
  companyAcceptedAt: string | null;
  companyAcceptedBy: string | null;
  companyAcceptanceDate: string;
  travelers: DashboardTraveler[];
  preparation?: { visa: PreparationProgress; flights: PreparationProgress };
  agreementActive: boolean;
  agreementReady: boolean;
  agreementReadinessMessage: string;
  acceptedTravelerIds: number[];
  agreementInvitationDeliveries: Record<number, AgreementInvitationDelivery>;
  latestTravelerListLinkCreatedAt: string | null;
  latestTravelerListCompletedAt: string | null;
  latestPaymentChoiceLinkCreatedAt: string | null;
  latestPaymentChoiceCompletedAt: string | null;
  latestPaymentChoiceInvitation: PaymentPreferenceInvitationState | null;
};

export type SquareMode = "sandbox" | "production";
