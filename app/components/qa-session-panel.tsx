"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  formatQaDate,
  formatQaTimeRange,
  googleCalendarUrl,
  qaTrips,
  upcomingQaSessions,
  type QaSession,
  type QaTripId,
} from "@/lib/qa-sessions";
import { QaIntakeForm } from "./qa-intake-form";
import type { QaIntakeTrip } from "@/lib/qa-intake";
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
  onActivate,
}: {
  session: QaSession;
  primaryLabel: string;
  emphasis?: "primary" | "secondary";
  onActivate?: (session: QaSession) => void;
}) {
  return (
    <div className={styles.actions}>
      <a
        className={emphasis === "primary" ? styles.primary : styles.secondary}
        href={session.meetUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onActivate?.(session)}
      >
        {primaryLabel}
      </a>
      <a className={styles.calendar} href={googleCalendarUrl(session)} target="_blank" rel="noopener noreferrer" onClick={() => onActivate?.(session)}>
        Add to Google Calendar
      </a>
    </div>
  );
}

function TellTrungLink({ href = "#guide" }: { href?: string }) {
  return <a className={styles.more} href={href}>Have a question or can&apos;t make these times? Tell Trung</a>;
}

function PostClickIntake({
  session,
  trip,
  onDismiss,
}: {
  session: QaSession;
  trip: QaIntakeTrip;
  onDismiss: () => void;
}) {
  return (
    <div className={styles.expand} role="region" aria-label="Optional Q&A reminder">
      <div className={styles.expandHead}>
        <p className={styles.lead}>Want a reminder and a chance to send Trung your question?</p>
        <button type="button" className={styles.dismiss} onClick={onDismiss}>Dismiss</button>
      </div>
      <QaIntakeForm compact hidePrompt id={`qa-intake-${session.trip}-${session.date}`} defaultTrip={trip} sessionDate={session.date} />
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

export function QaItineraryCta({ trip, nowIso, formHref = "#guide" }: { trip: QaTripId; nowIso: string; formHref?: string }) {
  const now = useNow(nowIso);
  const upcoming = useMemo(() => upcomingQaSessions(now, trip, 4), [now, trip]);
  const next = upcoming[0];
  const later = upcoming.slice(1, 4);
  const tripInfo = qaTrips[trip];
  const [opened, setOpened] = useState<QaSession | null>(null);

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
            <SessionActions session={next} primaryLabel="Join a free online Q&A" onActivate={setOpened} />
            {opened && <PostClickIntake session={opened} trip={trip} onDismiss={() => setOpened(null)} />}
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
        <TellTrungLink href={formHref} />
        <a className={styles.more} href="/qa">See Q&amp;A dates for every trip</a>
      </div>
    </section>
  );
}

export function QaTripListing({ nowIso, headingId = "qa-listing-title", formHref = "#guide" }: { nowIso: string; headingId?: string; formHref?: string }) {
  const now = useNow(nowIso);
  const trips = Object.values(qaTrips);
  const [opened, setOpened] = useState<QaSession | null>(null);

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
                      onActivate={setOpened}
                    />
                  </>
                ) : (
                  <p className={styles.meta}>No remaining 2027 session is listed for this trip.</p>
                )}
              </article>
            );
          })}
        </div>
        {opened && <PostClickIntake session={opened} trip={opened.trip} onDismiss={() => setOpened(null)} />}
        <TellTrungLink href={formHref} />
        <a className={styles.more} href="/qa">See the full 2027 Q&amp;A schedule</a>
      </div>
    </section>
  );
}

export function QaSchedule({ nowIso, formHref = "#guide", afterFirstMonth }: { nowIso: string; formHref?: string; afterFirstMonth?: ReactNode }) {
  const now = useNow(nowIso);
  const upcoming = useMemo(() => upcomingQaSessions(now), [now]);
  const [opened, setOpened] = useState<QaSession | null>(null);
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

  if (upcoming.length === 0) return <>{afterFirstMonth}<EmptySchedule /><TellTrungLink href={formHref} /></>;

  return (
    <div>
      {groups.map(([month, sessions], index) => (
        <div key={month}>
          <section className={styles.month} aria-labelledby={`qa-month-${month}`}>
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
                    onActivate={setOpened}
                  />
                  {opened?.meetUrl === session.meetUrl && (
                    <PostClickIntake session={opened} trip={session.trip} onDismiss={() => setOpened(null)} />
                  )}
                </article>
              ))}
            </div>
          </section>
          {index === 0 && afterFirstMonth}
        </div>
      ))}
      <TellTrungLink href={formHref} />
    </div>
  );
}

