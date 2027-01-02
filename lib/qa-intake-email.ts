import { formatQaTimeRange, googleCalendarUrl, sessionStart, type QaSession } from "./qa-sessions";
import { itineraryPdfForTrip, qaTripLabel } from "./qa-intake";
import { sendTripGuideEmailMessage } from "./mailersend-transactional";

const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const bodyStyle = "font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#000000";
const weekdayMonthDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "America/Indianapolis",
});

function emailTripName(trip: string) {
  return trip === "undecided" ? "Vietnam" : qaTripLabel(trip);
}

function sessionDay(session: QaSession) {
  return weekdayMonthDay.format(sessionStart(session));
}

function sessionStartTime(session: QaSession) {
  return formatQaTimeRange(session).split("–")[0];
}

export function buildQaConfirmationEmail(input: {
  firstName: string;
  trip: string;
  pagePath: string;
  timing?: string;
  session?: QaSession;
}) {
  const trip = emailTripName(input.trip);
  if (input.trip === "pandaw") {
    const url = "https://cookieparadisetravel.com/pandaw-river-cruises";
    const note = "Thanks for asking about Pandaw river cruises! I’ve received your trip details. If you have a particular route or sailing date in mind, you can reply to this email.";
    return {
      subject: "Your Pandaw river cruise inquiry",
      text: [
        `Hi ${input.firstName},`, "", note, "", `Explore Pandaw river cruises: ${url}`, "",
        "Trung Le", "Cookie Paradise Travel Company", "Take a bite of Việt Nam!",
      ].join("\n"),
      html: `<div style="max-width:600px;${bodyStyle}"><p>Hi ${escape(input.firstName)},</p><p>${note}</p><p><a href="${url}" style="color:#000000;text-decoration:underline">Explore Pandaw river cruises</a></p><p>Trung Le<br>Cookie Paradise Travel Company<br>Take a bite of Việt Nam!</p></div>`,
    };
  }
  const pdf = itineraryPdfForTrip(input.trip, input.pagePath, input.timing ?? "");
  const sessionLines = input.session
    ? [
      `Our next free Q&A is ${sessionDay(input.session)} at ${sessionStartTime(input.session)} ET on Google Meet. Bring any questions, big or small, and I'll walk you through the trip.`,
      "",
      `Join here: ${input.session.meetUrl}`,
      `Save it to your calendar: ${googleCalendarUrl(input.session)}`,
    ]
    : ["I'll share the next Q&A date with you as soon as it is set."];
  const pdfLines = pdf ? ["", `Want a first taste? Here's the day-by-day itinerary: ${pdf.href}`] : [];
  return {
    subject: `You're in for the ${trip} Q&A`,
    text: [
      `Hi ${input.firstName},`,
      "",
      `Thanks for reaching out! I'm glad you're curious about ${trip}.`,
      "",
      ...sessionLines,
      ...pdfLines,
      "",
      "See you there,",
      "Trung Le",
      "Cookie Paradise Travel Company",
      "Take a bite of Việt Nam!",
    ].join("\n"),
    html: `<div style="max-width:600px;${bodyStyle}"><p style="${bodyStyle}">Hi ${escape(input.firstName)},</p><p style="${bodyStyle}">Thanks for reaching out! I'm glad you're curious about ${escape(trip)}.</p>${
      input.session
        ? `<p style="${bodyStyle}">Our next free Q&amp;A is ${escape(sessionDay(input.session))} at ${escape(sessionStartTime(input.session))} ET on Google Meet. Bring any questions, big or small, and I'll walk you through the trip.</p><p style="${bodyStyle}">Join here: <a href="${escape(input.session.meetUrl)}" style="color:#000000;text-decoration:underline">${escape(input.session.meetUrl)}</a><br>Save it to your calendar: <a href="${escape(googleCalendarUrl(input.session))}" style="color:#000000;text-decoration:underline">${escape(googleCalendarUrl(input.session))}</a></p>`
        : `<p style="${bodyStyle}">I'll share the next Q&amp;A date with you as soon as it is set.</p>`
    }${pdf ? `<p style="${bodyStyle}">Want a first taste? Here's the day-by-day itinerary: <a href="${escape(pdf.href)}" style="color:#000000;text-decoration:underline">${escape(pdf.href)}</a></p>` : ""}<p style="${bodyStyle}">See you there,<br>Trung Le<br>Cookie Paradise Travel Company<br>Take a bite of Việt Nam!</p></div>`,
  };
}

export function buildQaReminderEmail(input: { firstName: string; trip: string; session: QaSession }) {
  const trip = emailTripName(input.trip);
  return {
    subject: "See you in an hour!",
    text: [
      `Hi ${input.firstName},`,
      "",
      `Our ${trip} Q&A starts in about an hour, at ${sessionStartTime(input.session)} ET. Grab a coffee and bring your questions. I'm looking forward to meeting you.`,
      "",
      `Join here: ${input.session.meetUrl}`,
      "",
      "Can't make it? Just reply with your question and I'll answer it.",
      "",
      "See you soon,",
      "Trung Le",
      "Cookie Paradise Travel Company",
      "Take a bite of Việt Nam!",
    ].join("\n"),
    html: `<div style="max-width:600px;${bodyStyle}"><p style="${bodyStyle}">Hi ${escape(input.firstName)},</p><p style="${bodyStyle}">Our ${escape(trip)} Q&amp;A starts in about an hour, at ${escape(sessionStartTime(input.session))} ET. Grab a coffee and bring your questions. I'm looking forward to meeting you.</p><p style="${bodyStyle}">Join here: <a href="${escape(input.session.meetUrl)}" style="color:#000000;text-decoration:underline">${escape(input.session.meetUrl)}</a></p><p style="${bodyStyle}">Can't make it? Just reply with your question and I'll answer it.</p><p style="${bodyStyle}">See you soon,<br>Trung Le<br>Cookie Paradise Travel Company<br>Take a bite of Việt Nam!</p></div>`,
  };
}

export async function sendQaConfirmationEmail(input: {
  toEmail: string; firstName: string; trip: string; pagePath: string; timing?: string; session?: QaSession;
}) {
  const message = buildQaConfirmationEmail(input);
  return sendTripGuideEmailMessage({ toEmail: input.toEmail, toName: input.firstName, ...message });
}

export async function sendQaReminderEmail(input: { toEmail: string; firstName: string; trip: string; session: QaSession }) {
  const message = buildQaReminderEmail(input);
  return sendTripGuideEmailMessage({ toEmail: input.toEmail, toName: input.firstName, ...message });
}
