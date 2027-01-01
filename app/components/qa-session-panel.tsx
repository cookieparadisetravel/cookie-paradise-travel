"use client";

import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  formatQaDate, formatQaTimeRange, googleCalendarUrl, qaTrips, upcomingQaSessions,
  type QaSession, type QaTripId,
} from "@/lib/qa-sessions";
import { IntakePlacement } from "./qa-intake-section";
import styles from "./qa-sessions.module.css";

function useNow(initialNowIso: string) {
  const [now, setNow] = useState(() => new Date(initialNowIso));
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

const monthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

function SessionRow({ session, primary, longLabel = false }: {
  session: QaSession;
  primary: boolean;
  longLabel?: boolean;
}) {
  const target = useRef<HTMLDivElement>(null);
  const setActive = useContext(IntakePlacement)?.setActive;
  const date = new Date(session.date + "T12:00:00Z");
  const name = qaTrips[session.trip].title;

  // When the schedule rolls forward, return the form to its regular spot.
  useEffect(() => {
    const node = target.current;
    return () => setActive?.(old => old?.target === node ? null : old);
  }, [setActive]);

  function offerForm(link: HTMLAnchorElement) {
    if (target.current) setActive?.({ session, link, target: target.current });
  }

  return (
    <article className={styles.event} aria-label={`${name}, ${formatQaDate(session)}`}>
      <div className={styles.row}>
        <time dateTime={session.date} className={styles.date}>
          <span className={styles.kicker}>{month.format(date)}</span>
          {date.getUTCDate()}
        </time>
        <div className={styles.eventTitle}>
          <h3>{name}</h3>
          <p>{weekday.format(date)} · {formatQaTimeRange(session).replace(" PM–", "–")}</p>
        </div>
        <div className={styles.actions}>
          <a className={primary ? styles.primary : styles.secondary} href={session.meetUrl}
            target="_blank" rel="noopener noreferrer" onClick={event => offerForm(event.currentTarget)}>
            {longLabel ? "Join a free online Q&A" : "Join this session"}
            <ArrowUpRight size={19} aria-hidden="true" />
          </a>
          <a className={styles.link} href={googleCalendarUrl(session)} target="_blank"
            rel="noopener noreferrer" onClick={event => offerForm(event.currentTarget)}>
            Add to Google Calendar
          </a>
        </div>
      </div>
      <div ref={target} />
    </article>
  );
}

function MoreLinks({ formHref, scheduleLabel }: { formHref: string; scheduleLabel?: string }) {
  return (
    <div className={styles.more}>
      <p>Have a question or can’t make these times? <a className={styles.link} href={formHref}>Tell Trung</a></p>
      {scheduleLabel && <a className={styles.link} href="/qa">{scheduleLabel}</a>}
    </div>
  );
}

function EmptySchedule() {
  return (
    <p className={styles.empty}>
      The listed 2027 sessions have ended. Email Trung at{" "}
      <a className={styles.link} href="mailto:trung@cookieparadise.co">trung@cookieparadise.co</a>{" "}
      and Cookie Paradise Travel Company will share the next date.
    </p>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <div className={styles.heading}><h2>{children}</h2><span>All times Eastern</span></div>;
}

function Invitation({ id, trip }: { id: string; trip?: QaTripId }) {
  return (
    <div className={styles.invite}>
      <div>
        <p className={styles.kicker}>Free Q&amp;A &nbsp;|&nbsp; 45 minutes &nbsp;|&nbsp; Google Meet</p>
        <h2 id={id} className={styles.title}>
          {trip ? <><em>Join a free</em> Online Q&amp;A</> : <><em>Ask about a trip</em> Before you book</>}
        </h2>
      </div>
      <p>{trip ? `Ask me about ${qaTrips[trip].title}.` : "I host a free Q&A every month for each itinerary."}{" "}
        I plan your trip, and an experienced tour leader guides your group in Vietnam.
        <span className={styles.kicker}>Trung Le &nbsp;|&nbsp; Your trip planner</span>
      </p>
    </div>
  );
}

export function QaItineraryCta({ trip, nowIso, formHref = "#guide" }: {
  trip: QaTripId; nowIso: string; formHref?: string;
}) {
  const [next, ...later] = upcomingQaSessions(useNow(nowIso), trip, 4);
  return (
    <section id="qa-session" className={styles.section} aria-labelledby="qa-session-title">
      <div className={styles.inner}>
        <Invitation id="qa-session-title" trip={trip} />
        {next ? <>
          <Heading>Next session</Heading>
          <SessionRow key={next.date} session={next} primary longLabel />
          {later.length > 0 && <>
            <h3 className={styles.later}>Later dates</h3>
            <ul className={styles.upcoming}>
              {later.map(session => <li key={session.date}>
                <strong>{formatQaDate(session)}</strong><span>{formatQaTimeRange(session)}</span>
              </li>)}
            </ul>
          </>}
        </> : <EmptySchedule />}
        <MoreLinks formHref={formHref} scheduleLabel="See Q&A dates for every trip" />
      </div>
    </section>
  );
}

export function QaTripListing({ nowIso, headingId = "qa-listing-title", formHref = "#guide" }: {
  nowIso: string; headingId?: string; formHref?: string;
}) {
  const now = useNow(nowIso);
  const next = upcomingQaSessions(now).filter((session, i, all) =>
    all.findIndex(other => other.trip === session.trip) === i);
  return (
    <section id="qa" className={styles.section} aria-labelledby={headingId}>
      <div className={styles.inner}>
        <Invitation id={headingId} />
        {next.length > 0 ? <>
          <Heading>Upcoming sessions</Heading>
          {next.map((session, i) => <SessionRow key={session.date} session={session} primary={i === 0} />)}
        </> : <EmptySchedule />}
        <MoreLinks formHref={formHref} scheduleLabel="See the full 2027 Q&A schedule" />
      </div>
    </section>
  );
}

export function QaSchedule({ nowIso, formHref = "#guide", afterFirstMonth }: {
  nowIso: string; formHref?: string; afterFirstMonth?: ReactNode;
}) {
  const now = useNow(nowIso);
  const groups = useMemo(() => {
    const months = new Map<string, QaSession[]>();
    for (const session of upcomingQaSessions(now)) {
      const key = session.date.slice(0, 7);
      const list = months.get(key) ?? [];
      list.push(session);
      months.set(key, list);
    }
    return [...months.entries()];
  }, [now]);

  const sections = groups.map(([key, sessions], index) => (
    <section className={styles.month} key={key} aria-label={monthYear.format(new Date(key + "-01T12:00:00Z"))}>
      <Heading>{monthYear.format(new Date(key + "-01T12:00:00Z"))}</Heading>
      {sessions.map((session, i) => (
        <SessionRow key={session.date} session={session} primary={index === 0 && i === 0} />
      ))}
    </section>
  ));

  return <>
    <div id="qa-dates" className={styles.first}>{sections[0] ?? <EmptySchedule />}</div>
    {afterFirstMonth}
    {sections.slice(1)}
    <MoreLinks formHref={formHref} />
  </>;
}

