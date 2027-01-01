export const QA_TIME_ZONE = "America/Indianapolis";
export const QA_DURATION_MINUTES = 45;
export const QA_DEFAULT_START_HOUR = 19;

export const qaTrips = {
  southern: {
    id: "southern",
    title: "Discover Southern Vietnam",
    shortTitle: "Southern Vietnam",
    path: "/southern-vietnam",
  },
  northern: {
    id: "northern",
    title: "Discover Northern Vietnam",
    shortTitle: "Northern Vietnam",
    path: "/northern-vietnam",
  },
  inDepth: {
    id: "inDepth",
    title: "Vietnam In-depth: North to South",
    shortTitle: "14-day North to South",
    path: "/vietnam-north-to-south",
  },
} as const;

export type QaTripId = keyof typeof qaTrips;

export type QaSession = {
  date: string;
  trip: QaTripId;
  meetUrl: string;
  startHour: 19 | 20;
};

type QaSessionInput = {
  date: string;
  trip: QaTripId;
  meetUrl: string;
  startHour?: 19 | 20;
};

// Update this list when a new year of sessions is scheduled.
// Dates are local calendar days in America/Indianapolis. Default start is 7:00 PM ET.
const qaSessionInputs: QaSessionInput[] = [
  { date: "2027-01-14", trip: "southern", meetUrl: "https://meet.google.com/spa-zvom-yco" },
  { date: "2027-01-21", trip: "northern", meetUrl: "https://meet.google.com/wmr-riiq-xma" },
  { date: "2027-01-28", trip: "inDepth", meetUrl: "https://meet.google.com/cwg-bbmt-nvc" },
  { date: "2027-02-04", trip: "southern", meetUrl: "https://meet.google.com/hgf-nbnf-nzq" },
  { date: "2027-02-11", trip: "northern", meetUrl: "https://meet.google.com/nis-phpp-weg" },
  { date: "2027-02-18", trip: "inDepth", meetUrl: "https://meet.google.com/rkm-puxn-ksz" },
  { date: "2027-03-04", trip: "southern", meetUrl: "https://meet.google.com/zks-shfb-hha" },
  { date: "2027-03-11", trip: "northern", meetUrl: "https://meet.google.com/ugm-gdsj-wvz" },
  { date: "2027-03-18", trip: "inDepth", meetUrl: "https://meet.google.com/per-xuoh-ndr" },
  { date: "2027-04-01", trip: "southern", meetUrl: "https://meet.google.com/jpq-qznc-shx" },
  { date: "2027-04-08", trip: "northern", meetUrl: "https://meet.google.com/nnu-yrja-csd" },
  { date: "2027-04-15", trip: "inDepth", meetUrl: "https://meet.google.com/vmn-invp-wfy" },
  { date: "2027-05-06", trip: "southern", meetUrl: "https://meet.google.com/vzj-ytxm-zzn" },
  { date: "2027-05-13", trip: "northern", meetUrl: "https://meet.google.com/ndt-riqa-ups" },
  { date: "2027-05-27", trip: "inDepth", meetUrl: "https://meet.google.com/axr-stwi-aee", startHour: 20 },
  { date: "2027-06-09", trip: "southern", meetUrl: "https://meet.google.com/nbq-ophq-ozi", startHour: 20 },
  { date: "2027-06-10", trip: "northern", meetUrl: "https://meet.google.com/znz-ghby-iwj", startHour: 20 },
  { date: "2027-06-24", trip: "inDepth", meetUrl: "https://meet.google.com/qrn-vvdj-cdt", startHour: 20 },
  { date: "2027-07-08", trip: "southern", meetUrl: "https://meet.google.com/rxw-iikn-vtz", startHour: 20 },
  { date: "2027-07-21", trip: "northern", meetUrl: "https://meet.google.com/deu-ubvs-ooi", startHour: 20 },
  { date: "2027-07-22", trip: "inDepth", meetUrl: "https://meet.google.com/bgu-fwip-kek", startHour: 20 },
  { date: "2027-08-05", trip: "southern", meetUrl: "https://meet.google.com/nzf-qwjk-ymp" },
  { date: "2027-08-19", trip: "northern", meetUrl: "https://meet.google.com/ppq-ckdr-yhy" },
  { date: "2027-08-26", trip: "inDepth", meetUrl: "https://meet.google.com/kwb-ustu-omp" },
  { date: "2027-09-02", trip: "southern", meetUrl: "https://meet.google.com/qys-njhe-jpa" },
  { date: "2027-09-09", trip: "northern", meetUrl: "https://meet.google.com/iov-baye-aey" },
  { date: "2027-09-30", trip: "inDepth", meetUrl: "https://meet.google.com/hdr-koxr-njn" },
  { date: "2027-10-07", trip: "southern", meetUrl: "https://meet.google.com/bpg-pbat-gbi" },
  { date: "2027-10-14", trip: "northern", meetUrl: "https://meet.google.com/yoo-qmwz-hhq" },
  { date: "2027-10-21", trip: "inDepth", meetUrl: "https://meet.google.com/aps-tyye-oji" },
  { date: "2027-11-04", trip: "southern", meetUrl: "https://meet.google.com/sao-bzpe-ivi" },
  { date: "2027-11-11", trip: "northern", meetUrl: "https://meet.google.com/mzq-dfyz-kwy" },
  { date: "2027-11-18", trip: "inDepth", meetUrl: "https://meet.google.com/ssu-hwun-vid" },
  { date: "2027-12-02", trip: "southern", meetUrl: "https://meet.google.com/rky-ryba-tti" },
  { date: "2027-12-09", trip: "northern", meetUrl: "https://meet.google.com/zhb-ybkv-dka" },
  { date: "2027-12-16", trip: "inDepth", meetUrl: "https://meet.google.com/zbc-ufwj-soz" },
];

export const qaSessions: QaSession[] = qaSessionInputs.map(session => ({
  ...session,
  startHour: session.startHour ?? QA_DEFAULT_START_HOUR,
}));

const weekdayDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: QA_TIME_ZONE,
});

const clockTime = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: QA_TIME_ZONE,
});

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** Convert a local America/Indianapolis date and time into a UTC Date. */
export function zonedLocalToUtc(date: string, hour: number, minute: number, timeZone = QA_TIME_ZONE): Date {
  const [year, month, day] = date.split("-").map(Number);
  let utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 4; i += 1) {
    const parts = zonedParts(new Date(utc), timeZone);
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const wanted = Date.UTC(year, month - 1, day, hour, minute, 0);
    const delta = wanted - asUtc;
    if (delta === 0) break;
    utc += delta;
  }
  return new Date(utc);
}

export function sessionStart(session: QaSession): Date {
  return zonedLocalToUtc(session.date, session.startHour, 0);
}

export function sessionEnd(session: QaSession): Date {
  return new Date(sessionStart(session).getTime() + QA_DURATION_MINUTES * 60_000);
}

export function isSessionUpcoming(session: QaSession, now = new Date()): boolean {
  return sessionEnd(session).getTime() > now.getTime();
}

export function upcomingQaSessions(now = new Date(), trip?: QaTripId, limit?: number): QaSession[] {
  const upcoming = qaSessions
    .filter(session => (!trip || session.trip === trip) && isSessionUpcoming(session, now))
    .sort((a, b) => sessionStart(a).getTime() - sessionStart(b).getTime());
  return typeof limit === "number" ? upcoming.slice(0, limit) : upcoming;
}

export function nextQaSession(now = new Date(), trip?: QaTripId): QaSession | undefined {
  return upcomingQaSessions(now, trip, 1)[0];
}

export function formatQaDate(session: QaSession): string {
  return weekdayDate.format(sessionStart(session));
}

export function formatQaTimeRange(session: QaSession): string {
  const start = clockTime.format(sessionStart(session));
  const end = clockTime.format(sessionEnd(session));
  return `${start}–${end} ET`;
}

function calendarStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function googleCalendarUrl(session: QaSession): string {
  const trip = qaTrips[session.trip];
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Free Q&A: ${trip.title}`,
    dates: `${calendarStamp(sessionStart(session))}/${calendarStamp(sessionEnd(session))}`,
    details: [
      `Join on Google Meet: ${session.meetUrl}`,
      "",
      `45-minute online Q&A about ${trip.title}.`,
      "Trung Le is the trip planner at Cookie Paradise Travel Company.",
      "An experienced tour leader leads the group in Vietnam.",
    ].join("\n"),
    location: session.meetUrl,
    ctz: QA_TIME_ZONE,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function qaTripSessions(trip: QaTripId): QaSession[] {
  return qaSessions.filter(session => session.trip === trip);
}
