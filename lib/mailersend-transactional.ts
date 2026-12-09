import { env } from "cloudflare:workers";
import { consultationBookingUrl } from "./consultation";
import { travelDisclosureEmailHtml, travelDisclosureText } from "./travel-disclosures";

export async function sendInquiryReminderEmail(input: { toEmail: string; toName: string; reminderDay: 3 | 7; testPreview?: boolean }) {
  const message = input.reminderDay === 3
    ? "Thank you for your interest in our Discover Southern Vietnam trip. If you have questions about the itinerary, accommodations, or what to expect, I would be happy to help."
    : "I wanted to follow up on your interest in our Discover Southern Vietnam trip. If you are still exploring your options or have any questions, I would be happy to talk them through with you.";
  const invitation = "You can book a 30-minute consultation with me on Google Meet at a time that works for you. There is no need to be ready to book the trip.";
  const previewNotice = `TEST PREVIEW: Day ${input.reminderDay} inquiry reminder. This email was sent to the owner for testing; customer inquiries and reminder schedules were not changed.`;
  const subject = input.reminderDay === 3 ? "Questions about Vietnam? Let's talk" : "Still exploring Vietnam? Book a 30-minute consultation";
  return sendEmail({
    toEmail: input.toEmail, toName: input.toName,
    subject: `${input.testPreview ? `[TEST: Day ${input.reminderDay}] ` : ""}${subject}`,
    text: [...(input.testPreview ? [previewNotice, ""] : []), `Hello ${input.toName},`, "", message, "", invitation, "", `Book your 30-minute consultation: ${consultationBookingUrl}`, "", "You can also reply to this email with your questions.", "", "Trung", "Cookie Paradise Travel Company"].join("\n"),
    html: `${input.testPreview ? `<p style="color:#000000;background:#fff3d6;border:1px solid #f7b658;padding:12px;font-weight:700">${escapeHtml(previewNotice)}</p>` : ""}<p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(message)}</p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(invitation)}</p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${consultationBookingUrl}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Book a 30-minute consultation</a></p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">You can also reply to this email with your questions.</p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Trung<br>Cookie Paradise Travel Company</p>`,
  });
}

type MailerSendAttachment = {
  content: string;
  filename: string;
  disposition: "attachment";
};

type SendEmailInput = {
  privateLink?: boolean;
  toEmail: string;
  toName: string;
  subject: string;
  html: string;
  text: string;
  attachments?: MailerSendAttachment[];
};

export function transactionalEmailConfigured() {
  const runtime = env as unknown as Record<string, string | undefined>;
  return Boolean(runtime.MAILERSEND_API_TOKEN?.trim() && runtime.MAILERSEND_FROM_EMAIL?.trim());
}

export async function sendPreparationEmail(input: SendEmailInput) {
  return sendEmail(input);
}
export async function sendVisaInformationEmail(input: SendEmailInput) {
  return sendEmail({ ...input, privateLink: true });
}

export async function sendTripGuideEmailMessage(input: SendEmailInput) {
  return sendEmail(input);
}

export async function sendOwnerInquiryEmail(input: {
  toEmail: string; inquiryId: number; fullName: string; partySize: number; readyToBook: boolean;
}) {
  const dashboardUrl = `https://cookieparadisetravel.com/admin/inquiries/${input.inquiryId}`;
  const subject = input.readyToBook ? "New Vietnam trip booking request" : "New Vietnam trip inquiry";
  const summary = `${input.fullName} submitted a website request for ${input.partySize} ${input.partySize === 1 ? "traveler" : "travelers"}.`;
  return sendEmail({
    toEmail: input.toEmail,
    toName: "Trung",
    subject,
    text: `${summary}\n\nOpen inquiry #${input.inquiryId}: ${dashboardUrl}`,
    html: `<p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(summary)}</p><p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${dashboardUrl}" style="color:#000000;text-decoration:underline">Open inquiry #${input.inquiryId}</a></p>`,
  });
}

export async function sendPandawRequestEmail(input: {
  toEmail: string; cruise: string; name: string; email: string; phone: string;
  travelWindow: string; travelers: number; notes: string;
}) {
  const lines = [
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Phone: ${input.phone}`,
    `Cruise: ${input.cruise}`,
    `Preferred travel window: ${input.travelWindow}`,
    `Travelers: ${input.travelers}`,
    ...(input.notes ? [`Notes: ${input.notes}`] : []),
  ];
  return sendEmail({
    privateLink: true,
    toEmail: input.toEmail,
    toName: "Trung",
    subject: `Pandaw booking request: ${input.cruise}`,
    text: lines.join("\n"),
    html: lines.map(line => `<p>${escapeHtml(line)}</p>`).join(""),
  });
}

export type TransactionalEmailResult = {
  messageId: string | null;
  sentAt: string;
};

export async function sendTravelerListInvitationEmail(input: {
  toEmail: string;
  toName: string;
  invitationUrl: string;
  partySize: number;
  expiresAt: string;
}) {
  const expires = formatDateTime(input.expiresAt);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Provide the traveler details for your Vietnam booking",
    text: [
      `Hello ${input.toName},`,
      "",
      `Thank you for choosing to continue with your Discover Southern Vietnam booking for ${input.partySize} travelers.`,
      "",
      "Before we can send each traveler the required agreement, please provide the legal name and email address for every traveler in your party:",
      input.invitationUrl,
      "",
      `This secure one-time link expires ${expires}.`,
      "No payment is collected on this page.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Thank you for choosing to continue with your <strong>Discover Southern Vietnam</strong> booking for ${input.partySize} travelers.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Before we can send each traveler the required agreement, please provide the legal name and email address for every traveler in your party.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${escapeHtml(input.invitationUrl)}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Provide traveler details</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This secure one-time link expires ${escapeHtml(expires)}. No payment is collected on this page.</p>
    `,
  });
}

export async function sendPaymentChoiceInvitationEmail(input: {
  toEmail: string;
  toName: string;
  invitationUrl: string;
  bookingTotalCents: number;
  expiresAt: string;
}) {
  const expires = formatDateTime(input.expiresAt);
  const total = money(input.bookingTotalCents);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Your Vietnam trip deposit and monthly installments",
    text: [
      `Hello ${input.toName},`,
      "",
      "All required Traveler Agreements for your booking have been completed.",
      `Confirmed booking total: ${total}`,
      "",
      "Use the secure link below to review your $500-per-traveler nonrefundable deposit and monthly installments, with the final payment due two calendar months before departure. Bookings accepted on or after that deadline require full payment. Continue to Square to review the exact schedule and pay:",
      input.invitationUrl,
      "",
      `This secure one-time link expires ${expires}.`,
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">All required Traveler Agreements for your booking have been completed.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><strong>Confirmed booking total: ${escapeHtml(total)}</strong></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Your payment plan starts with a $500-per-traveler nonrefundable deposit, followed by monthly installments. The final payment is due two calendar months before departure. Bookings accepted on or after that deadline require full payment. Use the secure link to continue to Square and review the exact schedule before paying.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${escapeHtml(input.invitationUrl)}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Review deposit and installments</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This secure one-time link expires ${escapeHtml(expires)}.</p>
    `,
  });
}

export async function sendAgreementInvitationEmail(input: {
  toEmail: string;
  toName: string;
  travelerName: string;
  invitationUrl: string;
  expiresAt: string;
}) {
  const expires = formatDateTime(input.expiresAt);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: `Review and sign the Traveler Agreement for ${input.travelerName}`,
    text: [
      `Hello ${input.toName},`,
      "",
      `Please review and electronically sign the Cookie Paradise Travel Company Traveler Agreement for ${input.travelerName}.`,
      "",
      `Secure link: ${input.invitationUrl}`,
      `This one-time link expires ${expires}.`,
      "",
      "After opening the link, you will be asked to request a separate verification code sent to this email address before signing.",
      "",
      "If you did not expect this message, please contact trung@cookieparadise.co.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Please review and electronically sign the Cookie Paradise Travel Company Traveler Agreement for <strong>${escapeHtml(input.travelerName)}</strong>.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${escapeHtml(input.invitationUrl)}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Open secure agreement</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This one-time link expires ${escapeHtml(expires)}.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">After opening the link, you will be asked to request a separate verification code sent to this email address before signing.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">If you did not expect this message, please contact <a href="mailto:trung@cookieparadise.co" style="color:#000000;text-decoration:underline">trung@cookieparadise.co</a>.</p>
    `,
  });
}

export async function sendAgreementReminderEmail(input: {
  toEmail: string;
  toName: string;
  travelerName: string;
  invitationUrl: string;
  expiresAt: string;
}) {
  const expires = formatDateTime(input.expiresAt);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: `Reminder: please sign the Traveler Agreement for ${input.travelerName}`,
    text: [
      `Hello ${input.toName},`, "",
      `We're following up on the Traveler Agreement for ${input.travelerName}. Our records show it has not yet been signed.`, "",
      "Please review and sign the agreement when you are ready so we can continue your booking.", "",
      `Review and sign: ${input.invitationUrl}`,
      `This secure link expires ${expires}.`, "",
      "Opening this link does not collect a payment. You will be asked to verify your email before signing if you have not already done so.", "",
      "If you have questions or no longer wish to proceed, reply to this email or contact trung@cookieparadise.co.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">We're following up on the Traveler Agreement for <strong>${escapeHtml(input.travelerName)}</strong>. Our records show it has not yet been signed.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Please review and sign the agreement when you are ready so we can continue your booking.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${escapeHtml(input.invitationUrl)}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Review and sign agreement</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This secure link expires ${escapeHtml(expires)}.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Opening this link does not collect a payment. You will be asked to verify your email before signing if you have not already done so.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">If you have questions or no longer wish to proceed, reply to this email or contact <a href="mailto:trung@cookieparadise.co" style="color:#000000;text-decoration:underline">trung@cookieparadise.co</a>.</p>
    `,
  });
}

export async function sendAgreementVerificationCodeEmail(input: {
  toEmail: string;
  toName: string;
  code: string;
  expiresInMinutes: number;
}) {
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Your Cookie Paradise Travel verification code",
    text: [
      `Hello ${input.toName},`,
      "",
      `Your verification code is: ${input.code}`,
      "",
      `This code expires in ${input.expiresInMinutes} minutes. Do not share it with anyone.`,
      "",
      "Cookie Paradise Travel Company will never ask for this code by phone or text message.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Your verification code is:</p>
      <p style="font-size:28px;font-weight:800;letter-spacing:0.2em;color:#000000">${escapeHtml(input.code)}</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This code expires in ${input.expiresInMinutes} minutes. Do not share it with anyone.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Cookie Paradise Travel Company will never ask for this code by phone or text message.</p>
    `,
  });
}

export async function sendSignedAgreementEmail(input: {
  toEmail: string;
  toName: string;
  travelerName: string;
  acceptedAt: string;
  pdfBase64: string;
  filename: string;
}) {
  const accepted = formatDateTime(input.acceptedAt);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: `Signed Traveler Agreement for ${input.travelerName}`,
    text: [
      `Hello ${input.toName},`,
      "",
      `Attached is your signed Cookie Paradise Travel Company Traveler Agreement for ${input.travelerName}.`,
      `It was electronically accepted on ${accepted}.`,
      "",
      "Please retain this PDF for your records.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Attached is your signed Cookie Paradise Travel Company Traveler Agreement for <strong>${escapeHtml(input.travelerName)}</strong>.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">It was electronically accepted on ${escapeHtml(accepted)}.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Please retain this PDF for your records.</p>
    `,
    attachments: [{ content: input.pdfBase64, filename: input.filename, disposition: "attachment" }],
  });
}

export async function sendTravelInsuranceReferralEmail(input: {
  toEmail: string;
  toName: string;
  paymentPreference: "payment_plan" | "full" | null;
}) {
  const affiliateUrl = "https://purchase.sevencorners.com/product/u/0/ecf1f871-6681-4c8c-b6fc-2017e2ffa317";
  const paymentAcknowledgment = input.paymentPreference === "full"
    ? "Thank you for paying for your Cookie Paradise Travel Company trip in full."
    : input.paymentPreference === "payment_plan"
      ? "Thank you for making your reservation deposit toward your Cookie Paradise Travel Company trip."
      : "Thank you for making a payment toward your Cookie Paradise Travel Company trip.";
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Consider travel insurance for your Vietnam trip",
    text: [
      `Hello ${input.toName},`,
      "",
      paymentAcknowledgment,
      "",
      "Travel insurance is not included in your trip price. We encourage you to consider whether travel insurance is appropriate for you. You may review available Seven Corners options using our referral link:",
      affiliateUrl,
      "",
      "Why consider Seven Corners? Seven Corners is a privately held travel insurance and healthcare company founded in 1993 and headquartered in Carmel, Indiana. It is BBB Accredited with an A+ rating and has an in-house 24/7 travel assistance team with live translation support in more than 130 languages. You can also speak with a licensed live agent before purchasing to compare available benefits, limits, exclusions, and optional coverage for your needs.",
      "",
      "Affiliate disclosure: Cookie Paradise Travel Company may receive marketing referral compensation if you purchase through this link. You are not required to purchase from Seven Corners, and you may choose any insurance provider.",
      "",
      "For questions about Seven Corners coverage, benefits, exclusions, or purchasing, contact Lakita Brewington at 317-455-3634 or Lakita.Brewington@sevencorners.com.",
      "",
      "Cookie Paradise Travel Company does not determine eligibility for coverage or provide advice about which policy is right for you.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(paymentAcknowledgment)}</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Travel insurance is not included in your trip price. We encourage you to consider whether travel insurance is appropriate for you.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${affiliateUrl}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Review Seven Corners options</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><strong>Why consider Seven Corners?</strong> Seven Corners is a privately held travel insurance and healthcare company founded in 1993 and headquartered in Carmel, Indiana. It is BBB Accredited with an A+ rating and has an in-house 24/7 travel assistance team with live translation support in more than 130 languages. You can also speak with a licensed live agent before purchasing to compare available benefits, limits, exclusions, and optional coverage for your needs.</p>
      <p style="font-size:16px;line-height:1.6;color:#000000"><strong>Affiliate disclosure:</strong> Cookie Paradise Travel Company may receive marketing referral compensation if you purchase through this link. You are not required to purchase from Seven Corners, and you may choose any insurance provider.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">For questions about Seven Corners coverage, benefits, exclusions, or purchasing, contact Lakita Brewington at <a href="tel:+13174553634" style="color:#000000;text-decoration:underline">317-455-3634</a> or <a href="mailto:Lakita.Brewington@sevencorners.com" style="color:#000000;text-decoration:underline">Lakita.Brewington@sevencorners.com</a>.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Cookie Paradise Travel Company does not determine eligibility for coverage or provide advice about which policy is right for you.</p>
    `,
  });
}

export async function sendAutopayAuthorizationInvitationEmail(input: {
  toEmail: string;
  toName: string;
  authorizationUrl: string;
  expiresAt: string;
}) {
  const expires = formatDateTime(input.expiresAt);
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Optional automatic installments for your Vietnam trip",
    text: [
      `Hello ${input.toName},`,
      "",
      "Thank you for making your reservation deposit for Discover Southern Vietnam.",
      "",
      "Automatic installments are optional. If you saved your card securely with Square and would like Square to charge the remaining installments automatically, use the secure link below. The page will show the exact remaining amounts and due dates before you authorize anything:",
      input.authorizationUrl,
      "",
      `This secure one-time link expires ${expires}.`,
      "If you prefer to make each installment manually, no action is required.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Thank you for making your reservation deposit for <strong>Discover Southern Vietnam</strong>.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Automatic installments are optional. If you saved your card securely with Square and would like Square to charge the remaining installments automatically, use the secure link below. The page will show the exact remaining amounts and due dates before you authorize anything.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><a href="${escapeHtml(input.authorizationUrl)}" style="display:inline-block;border-radius:999px;background:#f7b658;color:#000000;padding:12px 20px;text-decoration:none;font-weight:700">Review automatic installments</a></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">This secure one-time link expires ${escapeHtml(expires)}. If you prefer to make each installment manually, no action is required.</p>
    `,
  });
}

export async function sendAutopayAuthorizationConfirmationEmail(input: {
  toEmail: string;
  toName: string;
  authorizationText: string;
  cardBrand: string;
  cardLast4: string;
  schedule: Array<{ uid: string; dueDate: string; amountCents: number }>;
  totalCents: number;
}) {
  const scheduleText = input.schedule
    .map((payment) => `${formatCalendarDate(payment.dueDate)} — ${money(payment.amountCents)}`)
    .join("\n");
  const scheduleHtml = input.schedule
    .map((payment) => `<tr><td style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:8px 12px;border-bottom:1px solid #eadfce">${escapeHtml(formatCalendarDate(payment.dueDate))}</td><td style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:8px 12px;border-bottom:1px solid #eadfce;text-align:right;font-weight:700">${escapeHtml(money(payment.amountCents))}</td></tr>`)
    .join("");

  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Automatic installment authorization confirmed",
    text: [
      `Hello ${input.toName},`,
      "",
      `Automatic installments are now authorized for your ${input.cardBrand} card ending in ${input.cardLast4}.`,
      "",
      "Remaining payment schedule:",
      scheduleText,
      `Total authorized: ${money(input.totalCents)}`,
      "",
      "Authorization:",
      input.authorizationText,
      "",
      "To stop future automatic payments, email trung@cookieparadise.co at least 3 business days before a scheduled charge. Stopping automatic payments does not cancel your booking or change a payment deadline.",
      "",
      "Please keep this email for your records.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Automatic installments are now authorized for your <strong>${escapeHtml(input.cardBrand)} card ending in ${escapeHtml(input.cardLast4)}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;margin:18px 0"><thead><tr><th style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:8px 12px;text-align:left;background:#f7efe2">Due date</th><th style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:8px 12px;text-align:right;background:#f7efe2">Amount</th></tr></thead><tbody>${scheduleHtml}<tr><td style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:10px 12px;font-weight:700">Total authorized</td><td style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000;padding:10px 12px;text-align:right;font-weight:700">${escapeHtml(money(input.totalCents))}</td></tr></tbody></table>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000"><strong>Authorization:</strong></p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(input.authorizationText)}</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">To stop future automatic payments, email <a href="mailto:trung@cookieparadise.co" style="color:#000000;text-decoration:underline">trung@cookieparadise.co</a> at least 3 business days before a scheduled charge. Stopping automatic payments does not cancel your booking or change a payment deadline.</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Please keep this email for your records.</p>
    `,
  });
}

export async function sendAutopayStoppedEmail(input: {
  toEmail: string;
  toName: string;
}) {
  const message = "Automatic payments are turned off. Your remaining installments stay on your Square invoice to pay manually; your payment deadlines have not changed.";
  return sendEmail({
    toEmail: input.toEmail,
    toName: input.toName,
    subject: "Automatic installment payments turned off",
    text: [
      `Hello ${input.toName},`,
      "",
      message,
      "",
      "If you have questions, email trung@cookieparadise.co.",
    ].join("\n"),
    html: `
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">Hello ${escapeHtml(input.toName)},</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">${escapeHtml(message)}</p>
      <p style="font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000">If you have questions, email <a href="mailto:trung@cookieparadise.co" style="color:#000000;text-decoration:underline">trung@cookieparadise.co</a>.</p>
    `,
  });
}

// Readability takes precedence over branding in every outgoing website email.
// Keep fragment text and links explicitly black; use gold backgrounds for buttons.
function renderEmailDocument(html: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <style>
    :root { color-scheme: light; supported-color-schemes: light; }
    body, table, td, th, div, p, h1, h2, h3, li, strong, span, a, a:visited { color:#000000; }
    a[x-apple-data-detectors] { color:#000000 !important; text-decoration:underline !important; }
  </style>
</head>
<body bgcolor="#ffffff" style="margin:0;padding:0;background-color:#ffffff;color:#000000;font-family:Arial,sans-serif;font-size:16px;line-height:1.65">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;color:#000000">
    <tr><td align="center" style="padding:24px 16px;color:#000000">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <div style="max-width:600px;margin:0 auto;text-align:left;background-color:#ffffff;color:#000000;font-family:Arial,sans-serif;font-size:16px;line-height:1.65;overflow-wrap:anywhere">${html}</div>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendEmail(input: SendEmailInput): Promise<TransactionalEmailResult> {
  const runtime = env as unknown as Record<string, string | undefined>;
  const token = runtime.MAILERSEND_API_TOKEN?.trim();
  const fromEmail = runtime.MAILERSEND_FROM_EMAIL?.trim();
  const fromName = runtime.MAILERSEND_FROM_NAME?.trim() || "Cookie Paradise Travel Company";
  if (!token || !fromEmail) {
    throw new Error("Transactional email is not configured.");
  }

  const response = await fetch("https://api.mailersend.com/v1/email", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: { email: fromEmail, name: fromName },
      to: [{ email: input.toEmail, name: input.toName }],
      reply_to: { email: "trung@cookieparadise.co", name: "Trung Le" },
      subject: input.subject,
      html: renderEmailDocument(`${input.html}${travelDisclosureEmailHtml()}`),
      text: `${input.text}\n\n${travelDisclosureText()}`,
      attachments: input.attachments,
      ...(input.privateLink ? { settings: { track_clicks: false, track_opens: false, track_content: false } } : {}),
    }),
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Transactional email could not be sent (${response.status}). ${detail}`.trim());
  }

  return {
    messageId: response.headers.get("x-message-id"),
    sentAt: new Date().toISOString(),
  };
}

function formatDateTime(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString("en-US", {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "America/Indiana/Indianapolis",
      })
    : value;
}

function formatCalendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (!match) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))));
}

function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
