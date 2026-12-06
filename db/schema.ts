import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const webProspects = sqliteTable("web_prospects", {
  id: text("id").primaryKey().notNull(), sourceUrl: text("source_url").notNull().unique(), sourceHost: text("source_host").notNull(),
  title: text("title").notNull(), excerpt: text("excerpt").notNull(), sourceDate: text("source_date"),
  discoveredAt: text("discovered_at").notNull(), lastSeenAt: text("last_seen_at").notNull(), origin: text("origin").notNull(),
  matchReason: text("match_reason").notNull().default(""), searchQuery: text("search_query").notNull().default(""), targetYear: integer("target_year").notNull(),
  personName: text("person_name").notNull().default(""), travelTiming: text("travel_timing").notNull().default(""), partySize: text("party_size").notNull().default(""),
  contactChannel: text("contact_channel").notNull().default(""), fit: text("fit").notNull().default("review"), status: text("status").notNull().default("new"),
  notes: text("notes").notNull().default(""), nextAction: text("next_action").notNull().default(""), followUpDate: text("follow_up_date"),
  updatedAt: text("updated_at").notNull(), version: integer("version").notNull().default(0),
}, table => [index("web_prospects_status_idx").on(table.status, table.discoveredAt)]);
export const webProspectConfig = sqliteTable("web_prospect_config", {
  id: integer("id").primaryKey(), settingsJson: text("settings_json").notNull(), lastAttemptAt: text("last_attempt_at"), leaseId: text("lease_id"), leaseUntil: text("lease_until"),
});
export const webProspectRuns = sqliteTable("web_prospect_runs", {
  id: text("id").primaryKey().notNull(), startedAt: text("started_at").notNull(), finishedAt: text("finished_at"), status: text("status").notNull(),
  queriesCompleted: integer("queries_completed").notNull().default(0), resultsChecked: integer("results_checked").notNull().default(0), candidates: integer("candidates").notNull().default(0),
  added: integer("added").notNull().default(0), error: text("error"),
}, table => [index("web_prospect_runs_started_idx").on(table.startedAt)]);

export const tavilyProspectConfig = sqliteTable("tavily_prospect_config", {
  id: integer("id").primaryKey(), settingsJson: text("settings_json").notNull(), lastAttemptAt: text("last_attempt_at"), leaseId: text("lease_id"), leaseUntil: text("lease_until"),
});
export const tavilyProspectRuns = sqliteTable("tavily_prospect_runs", {
  id: text("id").primaryKey().notNull(), startedAt: text("started_at").notNull(), finishedAt: text("finished_at"), status: text("status").notNull(),
  queriesCompleted: integer("queries_completed").notNull().default(0), resultsChecked: integer("results_checked").notNull().default(0), candidates: integer("candidates").notNull().default(0),
  added: integer("added").notNull().default(0), error: text("error"),
}, table => [index("tavily_prospect_runs_started_idx").on(table.startedAt)]);

export const tripGuideLeads = sqliteTable("trip_guide_leads", {
  id: text("id").primaryKey(), firstName: text("first_name").notNull(), email: text("email").notNull(),
  phone: text("phone").notNull().default(""), city: text("city").notNull(), travelTiming: text("travel_timing").notNull(),
  referralCode: text("referral_code"), source: text("source").notNull(), status: text("status").notNull().default("new"),
  contactConsentedAt: text("contact_consented_at").notNull(), marketingConsent: integer("marketing_consent", { mode: "boolean" }).notNull().default(false),
  marketingConsentedAt: text("marketing_consented_at"), guideEmailStatus: text("guide_email_status").notNull().default("pending"),
  guideEmailClaimedAt: text("guide_email_claimed_at"), guideEmailSentAt: text("guide_email_sent_at"), guideEmailMessageId: text("guide_email_message_id"),
  ownerNotificationStatus: text("owner_notification_status").notNull().default("pending"), mailerLiteStatus: text("mailerlite_status").notNull().default("not_requested"),
  contactedAt: text("contacted_at"), consultationBookedAt: text("consultation_booked_at"), stopToken: text("stop_token").notNull(), createdAt: text("created_at").notNull(),
}, table => [uniqueIndex("trip_guide_leads_email_unique").on(table.email).where(sql`${table.email} <> ''`), uniqueIndex("trip_guide_leads_stop_token_unique").on(table.stopToken), index("trip_guide_leads_created_idx").on(table.createdAt)]);

export const tripGuideSubmissions = sqliteTable("trip_guide_submissions", {
  id: text("id").primaryKey(), leadId: text("lead_id").notNull().references(() => tripGuideLeads.id, { onDelete: "cascade" }),
  source: text("source").notNull(), formId: text("form_id").notNull().default(""),
  utmSource: text("utm_source").notNull().default(""), utmMedium: text("utm_medium").notNull().default(""),
  utmCampaign: text("utm_campaign").notNull().default(""), utmContent: text("utm_content").notNull().default(""),
  utmTerm: text("utm_term").notNull().default(""), audience: text("audience").notNull().default(""),
  campaignId: text("campaign_id").notNull().default(""), adSetId: text("ad_set_id").notNull().default(""), adId: text("ad_id").notNull().default(""),
  marketingConsent: integer("marketing_consent", { mode: "boolean" }).notNull().default(false), createdAt: text("created_at").notNull(),
}, table => [index("trip_guide_submissions_lead_idx").on(table.leadId)]);

export const tripGuideSubmissionPreferences = sqliteTable("trip_guide_submission_preferences", {
  submissionId: text("submission_id").primaryKey().references(() => tripGuideSubmissions.id, { onDelete: "cascade" }),
  contactConsent: integer("contact_consent", { mode: "boolean" }).notNull(),
  followupMode: text("followup_mode").notNull(),
});

// One sales process can begin with a guide and continue into an existing booking record.
export const inquirySales = sqliteTable("inquiry_sales", {
  id: text("id").primaryKey(),
  guideLeadId: text("guide_lead_id").references(() => tripGuideLeads.id, { onDelete: "cascade" }),
  bookingRequestId: integer("booking_request_id").references(() => bookingRequests.id, { onDelete: "cascade" }),
  cycleId: text("cycle_id").notNull().default("initial"), archivedAt: text("archived_at"),
  nextAction: text("next_action").notNull().default(""), followUpDate: text("follow_up_date"),
  consultationBookedAt: text("consultation_booked_at"), consultationStartsAt: text("consultation_starts_at"),
  consultationCompletedAt: text("consultation_completed_at"), calendarCheckedAt: text("calendar_checked_at"),
  createdAt: text("created_at").notNull(), updatedAt: text("updated_at").notNull(),
}, table => [uniqueIndex("inquiry_sales_guide_cycle_unique").on(table.guideLeadId,table.cycleId),uniqueIndex("inquiry_sales_booking_unique").on(table.bookingRequestId),index("inquiry_sales_follow_up_idx").on(table.followUpDate)]);
export const inquirySalesNotes = sqliteTable("inquiry_sales_notes", {
  id: text("id").primaryKey(), salesId: text("sales_id").notNull().references(() => inquirySales.id, { onDelete: "cascade" }),
  body: text("body").notNull(), createdBy: text("created_by").notNull(), createdAt: text("created_at").notNull(),
}, table => [index("inquiry_sales_notes_created_idx").on(table.salesId,table.createdAt)]);
export const inquiryInterestLevels = sqliteTable("inquiry_interest_levels", {
  salesId: text("sales_id").primaryKey().references(() => inquirySales.id, { onDelete: "cascade" }),
  level: text("level", {enum: ["High", "Ambivalent", "Unknown"]}).notNull().default("Unknown"),
});
export const inquiryLeadSources = sqliteTable("inquiry_lead_sources", {
  salesId: text("sales_id").primaryKey().references(() => inquirySales.id, { onDelete: "cascade" }),
  source: text("source").notNull(), updatedBy: text("updated_by").notNull(), updatedAt: text("updated_at").notNull(),
});
export const inquiryBookingInvitations = sqliteTable("inquiry_booking_invitations", {
  id: text("id").primaryKey(), salesId: text("sales_id").notNull().references(() => inquirySales.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(), expiresAt: text("expires_at").notNull(), revokedAt: text("revoked_at"),
  completedAt: text("completed_at"), completionNonce: text("completion_nonce"),
  bookingRequestId: integer("booking_request_id").references(() => bookingRequests.id),
  emailStatus: text("email_status").notNull().default("sending"), emailSentAt: text("email_sent_at"), emailMessageId: text("email_message_id"),
  createdAt: text("created_at").notNull(),
}, table => [uniqueIndex("inquiry_booking_invitations_token_unique").on(table.tokenHash),index("inquiry_booking_invitations_sales_idx").on(table.salesId,table.createdAt)]);

export const inquiryFollowupHistory = sqliteTable("inquiry_followup_history", {
  id: text("id").primaryKey(),
  guideLeadId: text("guide_lead_id").references(() => tripGuideLeads.id, { onDelete: "cascade" }),
  bookingRequestId: integer("booking_request_id").references(() => bookingRequests.id, { onDelete: "cascade" }),
  cycleId: text("cycle_id").notNull(), event: text("event").notNull(), status: text("status").notNull(),
  createdAt: text("created_at").notNull(), sentAt: text("sent_at"), messageId: text("message_id"), detailsJson: text("details_json"),
}, table => [index("inquiry_followup_history_guide_created_idx").on(table.guideLeadId,table.createdAt), index("inquiry_followup_history_booking_idx").on(table.bookingRequestId)]);

export const tripGuideReminders = sqliteTable("trip_guide_reminders", {
  leadId: text("lead_id").notNull().references(() => tripGuideLeads.id, { onDelete: "cascade" }), reminderDay: integer("reminder_day").notNull(),
  status: text("status").notNull(), claimedAt: text("claimed_at").notNull(), sentAt: text("sent_at"), messageId: text("message_id"),
}, table => [primaryKey({ columns: [table.leadId, table.reminderDay] })]);

export const bookingRequests = sqliteTable("booking_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tripSlug: text("trip_slug").notNull(),
  referralCode: text("referral_code"),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  departure: text("departure").notNull(),
  roomPreference: text("room_preference").notNull(),
  partySize: integer("party_size").notNull(),
  notes: text("notes").notNull().default(""),
  contactConsent: integer("contact_consent", { mode: "boolean" }).notNull().default(false),
  contactConsentedAt: text("contact_consented_at"),
  sellerOfTravelStateResident: integer("seller_of_travel_state_resident", { mode: "boolean" }).notNull().default(false),
  residenceState: text("residence_state"),
  marketingConsent: integer("marketing_consent", { mode: "boolean" }).notNull().default(false),
  marketingConsentedAt: text("marketing_consented_at"),
  mailerLiteStatus: text("mailerlite_status").notNull().default("not_requested"),
  ownerNotificationStatus: text("owner_notification_status").notNull().default("pending"),
  bookingIntent: text("booking_intent"),
  automatedBookingStatus: text("automated_booking_status").notNull().default("not_requested"),
  automatedBookingError: text("automated_booking_error"),
  automatedBookingUpdatedAt: text("automated_booking_updated_at"),
  confirmedBookingTotalCents: integer("confirmed_booking_total_cents"),
  paymentPreference: text("payment_preference"),
  paymentPreferenceSelectedAt: text("payment_preference_selected_at"),
  installmentAutopayAuthorized: integer("installment_autopay_authorized", { mode: "boolean" }).notNull().default(false),
  installmentAutopayAuthorizedAt: text("installment_autopay_authorized_at"),
  installmentAutopayPayerName: text("installment_autopay_payer_name"),
  installmentAutopayStatus: text("installment_autopay_status").notNull().default("not_requested"),
  installmentAutopayCardBrand: text("installment_autopay_card_brand"),
  installmentAutopayCardLast4: text("installment_autopay_card_last_4"),
  installmentAutopayError: text("installment_autopay_error"),
  installmentAutopayClaimedAt: text("installment_autopay_claimed_at"),
  squareCustomerId: text("square_customer_id"),
  // Existing inquiries were created while the site used Square Sandbox.
  // Save the active environment explicitly on every new inquiry; never switch an existing booking.
  squareEnvironment: text("square_environment", { enum: ["sandbox", "production"] }).notNull().default("sandbox"),
  squareDepositOrderId: text("square_deposit_order_id"),
  squareDepositInvoiceId: text("square_deposit_invoice_id"),
  squareDepositInvoiceStatus: text("square_deposit_invoice_status").notNull().default("not_created"),
  squareDepositInvoiceVersion: integer("square_deposit_invoice_version"),
  squareDepositClaimedAt: text("square_deposit_claimed_at"),
  squareDepositAmountCents: integer("square_deposit_amount_cents"),
  squareDepositInvoiceUrl: text("square_deposit_invoice_url"),
  squareDepositCreatedAt: text("square_deposit_created_at"),
  travelInsuranceReferralClaimedAt: text("travel_insurance_referral_claimed_at"),
  travelInsuranceReferralSentAt: text("travel_insurance_referral_sent_at"),
  travelInsuranceReferralMessageId: text("travel_insurance_referral_message_id"),
  companyAcceptedAt: text("company_accepted_at"),
  companyAcceptedBy: text("company_accepted_by"),
  status: text("status").notNull().default("new"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
});

export const bookingMealPreferences = sqliteTable("booking_meal_preferences", {
  bookingRequestId: integer("booking_request_id").primaryKey().references(() => bookingRequests.id, { onDelete: "cascade" }),
  allMealsIncluded: integer("all_meals_included", { mode: "boolean" }).notNull().default(false),
});

// Private owner updates, separate from the customer's original inquiry message.
export const inquiryOwnerNotes = sqliteTable("inquiry_owner_notes", {
  id: text("id").primaryKey(),
  bookingRequestId: integer("booking_request_id").notNull()
    .references(() => bookingRequests.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [index("inquiry_owner_notes_booking_created_idx").on(table.bookingRequestId, table.createdAt)]);

export const travelers = sqliteTable("travelers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingRequestId: integer("booking_request_id")
    .notNull()
    .references(() => bookingRequests.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  travelerType: text("traveler_type").notNull().default("adult"),
  dateOfBirth: text("date_of_birth"),
  guardianLegalName: text("guardian_legal_name"),
  guardianRelationship: text("guardian_relationship"),
  confirmedTripPriceCents: integer("confirmed_trip_price_cents"),
  confirmedOccupancy: text("confirmed_occupancy"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  index("travelers_booking_request_idx").on(table.bookingRequestId),
]);

export const travelerListInvitations = sqliteTable("traveler_list_invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingRequestId: integer("booking_request_id")
    .notNull()
    .references(() => bookingRequests.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: text("expires_at").notNull(),
  completedAt: text("completed_at"),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  uniqueIndex("traveler_list_invitations_token_hash_unique").on(table.tokenHash),
  index("traveler_list_invitations_booking_request_idx").on(table.bookingRequestId),
]);

export const paymentPreferenceInvitations = sqliteTable("payment_preference_invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingRequestId: integer("booking_request_id")
    .notNull()
    .references(() => bookingRequests.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  createdBy: text("created_by"),
  expiresAt: text("expires_at").notNull(),
  completedAt: text("completed_at"),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  uniqueIndex("payment_preference_invitations_token_hash_unique").on(table.tokenHash),
  index("payment_preference_invitations_booking_request_idx").on(table.bookingRequestId),
]);

export const autopayAuthorizationInvitations = sqliteTable("autopay_authorization_invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingRequestId: integer("booking_request_id")
    .notNull()
    .references(() => bookingRequests.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  recipientEmail: text("recipient_email").notNull(),
  expiresAt: text("expires_at").notNull(),
  invitationEmailSentAt: text("invitation_email_sent_at"),
  invitationEmailMessageId: text("invitation_email_message_id"),
  completedAt: text("completed_at"),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  uniqueIndex("autopay_authorization_invitations_token_hash_unique").on(table.tokenHash),
  index("autopay_authorization_invitations_booking_request_idx").on(table.bookingRequestId),
]);

export const autopayAuthorizations = sqliteTable("autopay_authorizations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingRequestId: integer("booking_request_id")
    .notNull()
    .references(() => bookingRequests.id, { onDelete: "restrict" }),
  invitationId: integer("invitation_id")
    .notNull()
    .references(() => autopayAuthorizationInvitations.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("saving"),
  cardholderName: text("cardholder_name").notNull(),
  cardholderEmail: text("cardholder_email").notNull(),
  consentedAt: text("consented_at").notNull(),
  consentedAtLocal: text("consented_at_local").notNull(),
  ipHash: text("ip_hash").notNull(),
  userAgent: text("user_agent").notNull(),
  agreementVersion: text("agreement_version").notNull(),
  authorizationVersion: text("authorization_version").notNull(),
  authorizationText: text("authorization_text").notNull(),
  squareCustomerId: text("square_customer_id").notNull(),
  squareCardId: text("square_card_id").notNull(),
  cardBrand: text("card_brand").notNull(),
  cardLast4: text("card_last_4").notNull(),
  squareInvoiceId: text("square_invoice_id").notNull(),
  scheduleSnapshot: text("schedule_snapshot").notNull(),
  totalCents: integer("total_cents").notNull(),
  finalDueDate: text("final_due_date").notNull(),
  squareInvoiceVersionAfterEnable: integer("square_invoice_version_after_enable"),
  confirmationEmailSentAt: text("confirmation_email_sent_at"),
  confirmationEmailError: text("confirmation_email_error"),
  stopRequestedAt: text("stop_requested_at"),
  stopSource: text("stop_source"),
  stoppedAt: text("stopped_at"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  uniqueIndex("autopay_authorizations_invitation_unique").on(table.invitationId),
  index("autopay_authorizations_booking_request_idx").on(table.bookingRequestId),
  index("autopay_authorizations_status_idx").on(table.status),
]);

export const autopayEvents = sqliteTable("autopay_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  authorizationId: integer("authorization_id")
    .notNull()
    .references(() => autopayAuthorizations.id, { onDelete: "restrict" }),
  eventType: text("event_type").notNull(),
  detail: text("detail").notNull(),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  index("autopay_events_authorization_idx").on(table.authorizationId),
  index("autopay_events_event_type_idx").on(table.eventType),
]);

export const agreementInvitations = sqliteTable("agreement_invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  travelerId: integer("traveler_id")
    .notNull()
    .references(() => travelers.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  agreementVersion: text("agreement_version").notNull(),
  agreementDocumentHash: text("agreement_document_hash").notNull(),
  agreementDocumentJson: text("agreement_document_json"),
  recipientEmail: text("recipient_email"),
  invitationEmailSentAt: text("invitation_email_sent_at"),
  invitationEmailMessageId: text("invitation_email_message_id"),
  verificationCodeHash: text("verification_code_hash"),
  verificationCodeSentAt: text("verification_code_sent_at"),
  verificationCodeExpiresAt: text("verification_code_expires_at"),
  verificationAttempts: integer("verification_attempts").notNull().default(0),
  emailVerifiedAt: text("email_verified_at"),
  expiresAt: text("expires_at").notNull(),
  acceptedAt: text("accepted_at"),
  revokedAt: text("revoked_at"),
  createdAt: text("created_at").notNull().default(sql.raw("CURRENT_TIMESTAMP")),
}, (table) => [
  uniqueIndex("agreement_invitations_token_hash_unique").on(table.tokenHash),
  index("agreement_invitations_traveler_idx").on(table.travelerId),
]);

export const agreementAcceptances = sqliteTable("agreement_acceptances", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invitationId: integer("invitation_id")
    .notNull()
    .references(() => agreementInvitations.id, { onDelete: "restrict" }),
  travelerId: integer("traveler_id")
    .notNull()
    .references(() => travelers.id, { onDelete: "restrict" }),
  agreementVersion: text("agreement_version").notNull(),
  agreementDocumentHash: text("agreement_document_hash").notNull(),
  signerType: text("signer_type").notNull(),
  signerLegalName: text("signer_legal_name").notNull(),
  travelerInitials: text("traveler_initials").notNull(),
  guardianRelationship: text("guardian_relationship"),
  minorDateOfBirth: text("minor_date_of_birth"),
  electronicSignatureConsent: integer("electronic_signature_consent", { mode: "boolean" }).notNull(),
  electronicRecordsDisclosureAccepted: integer("electronic_records_disclosure_accepted", { mode: "boolean" }).notNull().default(false),
  agreementConsent: integer("agreement_consent", { mode: "boolean" }).notNull(),
  depositAcknowledged: integer("deposit_acknowledged", { mode: "boolean" }).notNull(),
  cancellationAcknowledged: integer("cancellation_acknowledged", { mode: "boolean" }).notNull(),
  paymentScheduleAcknowledged: integer("payment_schedule_acknowledged", { mode: "boolean" }).notNull().default(false),
  healthFitnessAcknowledged: integer("health_fitness_acknowledged", { mode: "boolean" }).notNull().default(false),
  insuranceSelection: text("insurance_selection").notNull(),
  insuranceAcknowledged: integer("insurance_acknowledged", { mode: "boolean" }).notNull().default(false),
  releaseAcknowledged: integer("release_acknowledged", { mode: "boolean" }).notNull().default(false),
  liabilityLimitAcknowledged: integer("liability_limit_acknowledged", { mode: "boolean" }).notNull().default(false),
  safetyBriefingAcknowledged: integer("safety_briefing_acknowledged", { mode: "boolean" }).notNull().default(false),
  agreementViewedToEnd: integer("agreement_viewed_to_end", { mode: "boolean" }).notNull().default(false),
  insuranceProvider: text("insurance_provider"),
  photoMediaOptIn: integer("photo_media_opt_in", { mode: "boolean" }).notNull().default(false),
  ipHash: text("ip_hash").notNull(),
  userAgent: text("user_agent").notNull(),
  recipientEmail: text("recipient_email"),
  agreementSnapshot: text("agreement_snapshot"),
  acceptanceRecordHash: text("acceptance_record_hash"),
  signedPdfBase64: text("signed_pdf_base64"),
  signedPdfSha256: text("signed_pdf_sha256"),
  confirmationEmailSentAt: text("confirmation_email_sent_at"),
  confirmationEmailMessageId: text("confirmation_email_message_id"),
  retentionUntil: text("retention_until"),
  acceptedAt: text("accepted_at").notNull(),
}, (table) => [
  uniqueIndex("agreement_acceptances_invitation_unique").on(table.invitationId),
  index("agreement_acceptances_traveler_idx").on(table.travelerId),
]);

// Partner windows are started by the owner when promotional materials are delivered.
export const salonReferralPilots = sqliteTable("salon_referral_pilots", {
  code: text("code").primaryKey(),
  materialsReceivedOn: text("materials_received_on").notNull(),
  updatedBy: text("updated_by").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// A traveler receives at most one seven-day reminder, even after replacement invitations.
// The reminder token points to the same invitation, so both email links share one acceptance.
export const agreementReminders = sqliteTable("agreement_reminders", {
  travelerId: integer("traveler_id").primaryKey().references(() => travelers.id, { onDelete: "cascade" }),
  invitationId: integer("invitation_id").notNull().references(() => agreementInvitations.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  firstEmailSentAt: text("first_email_sent_at").notNull(),
  claimedAt: text("claimed_at").notNull(),
  status: text("status", { enum: ["sending", "sent", "failed", "skipped"] }).notNull(),
  sentAt: text("sent_at"),
  messageId: text("message_id"),
  error: text("error"),
}, (table) => [uniqueIndex("agreement_reminders_token_hash_unique").on(table.tokenHash)]);
// One record per actual traveler; inquiries and party-size estimates never earn commissions.
export const salonReferralCompletions = sqliteTable("salon_referral_completions", {
  travelerId: integer("traveler_id").primaryKey().references(() => travelers.id, { onDelete: "restrict" }),
  qualifiedOn: text("qualified_on").notNull(),
  successful: integer("successful", { mode: "boolean" }).notNull().default(false),
  reviewedBy: text("reviewed_by").notNull(),
  reviewedAt: text("reviewed_at").notNull(),
});

// Owner-confirmed individual payee; partner links alone identify only the shop.
export const referralRecipients = sqliteTable("referral_recipients", {
  travelerId: integer("traveler_id").primaryKey().references(() => travelers.id, { onDelete: "cascade" }),
  referrerName: text("referrer_name").notNull(),
  updatedBy: text("updated_by").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const inquiryCouples = sqliteTable("inquiry_couples", {
  primaryGuideId: text("primary_guide_id").primaryKey().notNull().references(() => tripGuideLeads.id, { onDelete: "cascade" }),
  partnerGuideId: text("partner_guide_id").notNull().unique().references(() => tripGuideLeads.id, { onDelete: "cascade" }),
  createdBy: text("created_by").notNull(), createdAt: text("created_at").notNull(),
});

export const inquiryReminders = sqliteTable("inquiry_reminders", {
  email: text("email").notNull(),
  reminderDay: integer("reminder_day").notNull(),
  inquiryId: integer("inquiry_id").notNull().references(() => bookingRequests.id, { onDelete: "cascade" }),
  claimedAt: text("claimed_at").notNull(),
  status: text("status", { enum: ["sending", "sent", "failed", "skipped"] }).notNull(),
  sentAt: text("sent_at"),
  messageId: text("message_id"),
  error: text("error"),
}, (table) => [primaryKey({ columns: [table.email, table.reminderDay] })]);

export const consultationBookings = sqliteTable("consultation_bookings", {
  email: text("email").primaryKey(),
  observedAt: text("observed_at").notNull(),
});

export const welcomeCredits = sqliteTable("welcome_credits", {
  id: text("id").primaryKey().notNull(), email: text("email").notNull().unique(), name: text("name").notNull(),
  source: text("source").notNull(), createdAt: text("created_at").notNull(), consentText: text("consent_text").notNull(), termsText: text("terms_text").notNull(),
  syncStatus: text("sync_status").notNull().default("pending"), syncAttemptAt: text("sync_attempt_at"), syncLease: text("sync_lease"),
  redeemedAt: text("redeemed_at"), bookingReference: text("booking_reference").unique(), redeemedBy: text("redeemed_by"),
});
export const welcomeCreditLimits = sqliteTable("welcome_credit_limits", {
  key: text("key").primaryKey().notNull(), attempts: integer("attempts").notNull(), expiresAt: integer("expires_at").notNull(),
});
