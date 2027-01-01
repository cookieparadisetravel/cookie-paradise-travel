import { formatQaDate, formatQaTimeRange, googleCalendarUrl, type QaSession } from "./qa-sessions";
import { itineraryPdfForTrip, qaTripLabel } from "./qa-intake";
import { sendTripGuideEmailMessage } from "./mailersend-transactional";

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const bodyStyle = "font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000";

export function buildQaConfirmationEmail(input: {
  firstName: string;
  trip: string;
  pagePath: string;
  session?: QaSession;
}) {
  const trip = qaTripLabel(input.trip);
  const pdf = itineraryPdfForTrip(input.trip, input.pagePath);
  const sessionLines = input.session
    ? [
      `The next free online Q&A for this trip is ${formatQaDate(input.session)}, ${formatQaTimeRange(input.session)}, on Google Meet:`,
      input.session.meetUrl,
      "",
      "Add it to your calendar:",
      googleCalendarUrl(input.session),
    ]
    : ["The listed 2027 Q&A dates for this trip have ended. Reply to this email and I will share the next date."];
  const pdfLines = pdf ? ["", "Here is the itinerary:", pdf.href] : [];
  return {
    subject: "Your Vietnam Q&A details",
    text: [
      `Hello ${input.firstName},`,
      "",
      "Thank you for writing to Cookie Paradise Travel Company.",
      "",
      `I have your details for ${trip}.`,
      "",
      ...sessionLines,
      ...pdfLines,
      "",
      "You can see every upcoming session here:",
      "https://cookieparadisetravel.com/qa",
      "",
      "You can reply to this email with any question. No payment or booking is required.",
      "",
      "Trung Le",
      "Cookie Paradise Travel Company",
    ].join("\n"),
    html: `<div style="max-width:600px;${bodyStyle}"><p style="${bodyStyle}">Hello ${escape(input.firstName)},</p><p style="${bodyStyle}">Thank you for writing to Cookie Paradise Travel Company.</p><p style="${bodyStyle}">I have your details for ${escape(trip)}.</p>${
      input.session
        ? `<p style="${bodyStyle}">The next free online Q&amp;A for this trip is ${escape(formatQaDate(input.session))}, ${escape(formatQaTimeRange(input.session))}, on Google Meet:</p><p style="${bodyStyle}"><a href="${escape(input.session.meetUrl)}" style="color:#000000;text-decoration:underline">${escape(input.session.meetUrl)}</a></p><p style="${bodyStyle}"><a href="${escape(googleCalendarUrl(input.session))}" style="color:#000000;text-decoration:underline">Add it to your calendar</a></p>`
        : `<p style="${bodyStyle}">The listed 2027 Q&amp;A dates for this trip have ended. Reply to this email and I will share the next date.</p>`
    }${pdf ? `<p style="${bodyStyle}"><a href="${escape(pdf.href)}" style="color:#000000;text-decoration:underline">${escape(pdf.label)}</a></p>` : ""}<p style="${bodyStyle}">You can see every upcoming session here: <a href="https://cookieparadisetravel.com/qa" style="color:#000000;text-decoration:underline">cookieparadisetravel.com/qa</a></p><p style="${bodyStyle}">You can reply to this email with any question. No payment or booking is required.</p><p style="${bodyStyle}">Trung Le<br>Cookie Paradise Travel Company</p></div>`,
  };
}

export function buildQaReminderEmail(input: { firstName: string; trip: string; session: QaSession }) {
  const trip = qaTripLabel(input.trip);
  return {
    subject: "Your Vietnam Q&A starts in about an hour",
    text: [
      `Hello ${input.firstName},`,
      "",
      `This is a reminder that the free online Q&A for ${trip} starts at ${formatQaTimeRange(input.session).split("–")[0]} ET today.`,
      "",
      "Join on Google Meet:",
      input.session.meetUrl,
      "",
      "The session lasts 45 minutes. You can reply with a question if you cannot attend.",
      "",
      "Trung Le",
      "Cookie Paradise Travel Company",
    ].join("\n"),
    html: `<div style="max-width:600px;${bodyStyle}"><p style="${bodyStyle}">Hello ${escape(input.firstName)},</p><p style="${bodyStyle}">This is a reminder that the free online Q&amp;A for ${escape(trip)} starts at ${escape(formatQaTimeRange(input.session).split("–")[0])} ET today.</p><p style="${bodyStyle}">Join on Google Meet: <a href="${escape(input.session.meetUrl)}" style="color:#000000;text-decoration:underline">${escape(input.session.meetUrl)}</a></p><p style="${bodyStyle}">The session lasts 45 minutes. You can reply with a question if you cannot attend.</p><p style="${bodyStyle}">Trung Le<br>Cookie Paradise Travel Company</p></div>`,
  };
}

export async function sendQaConfirmationEmail(input: {
  toEmail: string; firstName: string; trip: string; pagePath: string; session?: QaSession;
}) {
  const message = buildQaConfirmationEmail(input);
  return sendTripGuideEmailMessage({ toEmail: input.toEmail, toName: input.firstName, ...message });
}

export async function sendQaReminderEmail(input: { toEmail: string; firstName: string; trip: string; session: QaSession }) {
  const message = buildQaReminderEmail(input);
  return sendTripGuideEmailMessage({ toEmail: input.toEmail, toName: input.firstName, ...message });
}
