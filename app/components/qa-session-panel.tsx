"use client";

import { useEffect, useMemo, useState } from "react";
import {
  formatQaDate,
  formatQaTimeRange,
  googleCalendarUrl,
  qaTrips,
  upcomingQaSessions,
  type QaSession,
  type QaTripId,
} from "@/lib/qa-sessions";
import styles from "./qa-sessions.module.css";

function useNow(initialNowIso: string) {
  const [now, setNow] = useState(() => new Date(initialNowIso));
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function SessionActions({
  session,
  primaryLabel,
  emphasis = "primary",
}: {
  session: QaSession;
  primaryLabel: string;
  emphasis?: "primary" | "secondary";
}) {
  return (
    <div className={styles.actions}>
      <a
        className={emphasis === "primary" ? styles.primary : styles.secondary}
        href={session.meetUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {primaryLabel}
      </a>
      <a className={styles.calendar} href={googleCalendarUrl(session)} target="_blank" rel="noopener noreferrer">
        Add to Google Calendar
      </a>
    </div>
  );
}

function EmptySchedule() {
  return (
    <p className={styles.empty}>
      The listed 2027 sessions have ended. Email Trung at{" "}
      <a href="mailto:trung@cookieparadise.co">trung@cookieparadise.co</a>
      {" "}and Cookie Paradise Travel Company will share the next date.
    </p>
  );
}

export function QaItineraryCta({ trip, nowIso }: { trip: QaTripId; nowIso: string }) {
  const now = useNow(nowIso);
  const upcoming = useMemo(() => upcomingQaSessions(now, trip, 4), [now, trip]);
  const next = upcoming[0];
  const later = upcoming.slice(1, 4);
  const tripInfo = qaTrips[trip];

  return (
    <section id="qa-session" className={styles.section} aria-labelledby="qa-session-title">
      <div className={styles.inner}>
        <p className={styles.kicker}>Free online Q&amp;A</p>
        <h2 id="qa-session-title" className={styles.title}>Join a free online Q&amp;A</h2>
        <p className={styles.lead}>
          Ask Trung about {tripInfo.title}. Each session lasts 45 minutes on Google Meet.
        </p>
        <p className={styles.note}>
          Trung is your trip planner at Cookie Paradise Travel Company. An experienced tour leader leads the group in Vietnam.
        </p>
        {next ? (
          <article className={styles.card}>
            <p className={styles.when}>{formatQaDate(next)}</p>
            <p className={styles.meta}>{formatQaTimeRange(next)} · 45 minutes · Google Meet</p>
            <SessionActions session={next} primaryLabel="Join a free online Q&A" />
            {later.length > 0 && (
              <ul className={styles.upcoming}>
                {later.map(session => (
                  <li key={session.date}>
                    <strong>{formatQaDate(session)}</strong>
                    <span>{formatQaTimeRange(session)}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ) : (
          <EmptySchedule />
        )}
        <a className={styles.more} href="/qa">See Q&amp;A dates for every trip</a>
      </div>
    </section>
  );
}

export function QaTripListing({ nowIso, headingId = "qa-listing-title" }: { nowIso: string; headingId?: string }) {
  const now = useNow(nowIso);
  const trips = Object.values(qaTrips);

  return (
    <section id="qa" className={styles.section} aria-labelledby={headingId}>
      <div className={styles.inner}>
        <p className={styles.kicker}>Free Q&amp;A sessions</p>
        <h2 id={headingId} className={styles.title}>Ask about a trip before you book</h2>
        <p className={styles.lead}>
          Cookie Paradise Travel Company hosts one free online Q&amp;A for each itinerary each month.
        </p>
        <p className={styles.note}>
          Trung plans the journeys. An experienced tour leader leads the group in Vietnam. Sessions last 45 minutes on Google Meet.
        </p>
        <div className={styles.grid}>
          {trips.map(trip => {
            const next = upcomingQaSessions(now, trip.id, 1)[0];
            const soonest = upcomingQaSessions(now, undefined, 1)[0];
            return (
              <article className={styles.tripCard} key={trip.id}>
                <p className={styles.kicker}>{trip.shortTitle}</p>
                <h3>{trip.title}</h3>
                {next ? (
                  <>
                    <p className={styles.when}>{formatQaDate(next)}</p>
                    <p className={styles.meta}>{formatQaTimeRange(next)} · Google Meet</p>
                    <SessionActions
                      session={next}
                      primaryLabel="Join a free online Q&A"
                      emphasis={soonest?.meetUrl === next.meetUrl ? "primary" : "secondary"}
                    />
                  </>
                ) : (
                  <p className={styles.meta}>No remaining 2027 session is listed for this trip.</p>
                )}
              </article>
            );
          })}
        </div>
        <a className={styles.more} href="/qa">See the full 2027 Q&amp;A schedule</a>
      </div>
    </section>
  );
}

export function QaSchedule({ nowIso }: { nowIso: string }) {
  const now = useNow(nowIso);
  const upcoming = useMemo(() => upcomingQaSessions(now), [now]);
  const groups = useMemo(() => {
    const months = new Map<string, QaSession[]>();
    for (const session of upcoming) {
      const key = session.date.slice(0, 7);
      const list = months.get(key) ?? [];
      list.push(session);
      months.set(key, list);
    }
    return [...months.entries()];
  }, [upcoming]);

  if (upcoming.length === 0) return <EmptySchedule />;

  return (
    <div>
      {groups.map(([month, sessions]) => (
        <section className={styles.month} key={month} aria-labelledby={`qa-month-${month}`}>
          <h2 id={`qa-month-${month}`}>
            {new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
              .format(new Date(`${month}-01T12:00:00Z`))}
          </h2>
          <div className={styles.list}>
            {sessions.map(session => (
              <article className={styles.row} key={`${session.trip}-${session.date}`}>
                <div>
                  <strong>{qaTrips[session.trip].title}</strong>
                  <p>{formatQaDate(session)}</p>
                  <p>{formatQaTimeRange(session)} · 45 minutes · Google Meet</p>
                </div>
                <SessionActions
                  session={session}
                  primaryLabel="Join this session"
                  emphasis={session.meetUrl === upcoming[0]?.meetUrl ? "primary" : "secondary"}
                />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

