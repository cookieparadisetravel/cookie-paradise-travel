"use client";

import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { IntakePlacement } from "./qa-intake-section";
import { loadTurnstileScript } from "./booking-dialog";
import { attributionFromSearch } from "@/lib/trip-guide";
import { isMeasuredLeadStatus, leadCustomData, metaLeadEventId } from "@/lib/meta-pixel";
import { trackMetaLead } from "./meta-pixel";
import {
  departuresForTrip,
  firstNameFromFullName,
  itineraryPdfForTrip,
  qaInterestOptions,
  qaNewsletterConsentText,
  qaPartyChoices,
  qaSmsConsentText,
  qaTripChoices,
  sessionForIntake,
  type QaIntakeTrip,
  type QaInterest,
  type QaPartySize,
} from "@/lib/qa-intake";
import {
  formatQaDate,
  formatQaTimeRange,
  googleCalendarUrl,
  qaTrips,
  type QaSession,
} from "@/lib/qa-sessions";
import styles from "./qa-intake-form.module.css";

export type QaIntakePrefill = {
  trip?: QaIntakeTrip;
  sessionDate?: string;
};

export function QaIntakeForm({
  id = "guide",
  defaultTrip = "undecided",
  sectioned = false,
}: {
  id?: string;
  defaultTrip?: QaIntakeTrip;
  sectioned?: boolean;
}) {
  const flow = useContext(IntakePlacement);
  const open = flow?.active;
  const sessionDate = open?.session.date ?? "";
  const [seed, setSeed] = useState(sessionDate);
  // Keep inputs on the form owner when the display moves between slots.
  const [contact, setContact] = useState({ fullName: "", email: "", phone: "", question: "", smsConsent: false, newsletterConsent: false });
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const submissionId = useRef<string | null>(null);
  const leadTracked = useRef(false);
  const [token, setToken] = useState("");
  const [trip, setTrip] = useState<QaIntakeTrip>(defaultTrip);
  const [interests, setInterests] = useState<QaInterest[]>([]);
  const [timing, setTiming] = useState("not_sure");
  const [partySize, setPartySize] = useState<QaPartySize | "">("");
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [error, setError] = useState("");
  const [verificationError, setVerificationError] = useState("");
  const [thanks, setThanks] = useState<{ firstName: string; emailStatus: string; trip: QaIntakeTrip; timing: string; session?: QaSession } | null>(null);

  if (seed !== sessionDate) {
    setSeed(sessionDate);
    setToken("");
    setVerificationError("");
    if (open && trip !== open.session.trip) {
      setTrip(open.session.trip);
      setTiming("not_sure");
    }
    if (status === "success" && open && thanks?.session?.date !== sessionDate) {
      setContact({ fullName: "", email: "", phone: "", question: "", smsConsent: false, newsletterConsent: false });
      setInterests([]);
      setPartySize("");
      setTiming("not_sure");
      setStatus("idle");
      setThanks(null);
    }
  }

  useEffect(() => {
    if (status !== "idle") return;
    let active = true;
    void loadTurnstileScript().then(() => {
      if (!active || !widget.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAFFgsW7CiOEkimz7",
        action: "qa_intake", theme: "light", size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "flexible",
        callback: value => { if (!active) return; setToken(value); setVerificationError(""); },
        "expired-callback": () => { if (active) setToken(""); },
        "error-callback": () => { if (!active) return; setToken(""); setVerificationError("Verification could not load. Please refresh and try again."); },
      });
    }).catch(() => { if (active) setVerificationError("Verification could not load. Please refresh and try again."); });
    return () => { active = false; if (widgetId.current) window.turnstile?.remove(widgetId.current); widgetId.current = null; };
  }, [status, sessionDate]);

  const departures = useMemo(() => departuresForTrip(trip), [trip]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { setError("Please complete the human verification."); return; }
    if (!partySize) { setError("Please choose how many people are traveling, including you."); return; }
    const data = new FormData(event.currentTarget);
    const phone = String(data.get("phone") || "").trim();
    const smsConsent = data.get("smsConsent") === "on";
    if (smsConsent && !phone) { setError("Add a phone number if you want text reminders."); return; }
    submissionId.current ??= crypto.randomUUID();
    setStatus("saving"); setError("");
    try {
      const response = await fetch("/api/qa-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: data.get("fullName"),
          email: data.get("email"),
          phone,
          trip,
          interests,
          timing,
          partySize,
          question: data.get("question") || "",
          smsConsent,
          newsletterConsent: data.get("newsletterConsent") === "on",
          pagePath: window.location.pathname,
          sessionDate,
          submissionId: submissionId.current,
          turnstileToken: token,
          website: data.get("website") || "",
          attribution: attributionFromSearch(window.location.search),
        }),
      });
      const result = await response.json() as { error?: string; emailStatus?: string; firstName?: string; trip?: QaIntakeTrip; sessionDate?: string };
      if (!response.ok) throw new Error(result.error || "We could not save your details. Please try again.");
      const eventId = metaLeadEventId(submissionId.current);
      if (isMeasuredLeadStatus(response.status) && eventId && !leadTracked.current) {
        leadTracked.current = true;
        try { trackMetaLead(eventId, leadCustomData()); } catch { /* Confirmation does not depend on the pixel. */ }
      }
      const savedTrip = result.trip ?? trip;
      setThanks({
        firstName: result.firstName || firstNameFromFullName(String(data.get("fullName") || "")),
        emailStatus: result.emailStatus ?? "",
        trip: savedTrip,
        timing,
        session: sessionForIntake(savedTrip, result.sessionDate || sessionDate),
      });
      submissionId.current = null;
      leadTracked.current = false;
      setStatus("success");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We could not save your details. Please try again.");
      setStatus("idle");
      setToken("");
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    }
  }

  function display(content: React.ReactNode) {
    if (open && flow) {
      const { session, target, link } = open;
      return createPortal(
        <section id={id} className={styles.shell} aria-label="Optional Q&A details">
          <div className={styles.layout}>
            <aside className={styles.side}>
              <p className={styles.kicker}>Optional Q&amp;A details</p>
              {!thanks && <h2 className={styles.title}>Want a reminder and a chance to send Trung your question?</h2>}
              <p>{qaTrips[session.trip].shortTitle}<br />{formatQaDate(session)}<br />{formatQaTimeRange(session)}</p>
              <button type="button" className={styles.calendar} onClick={() => {
                flow.setActive(null);
                link.focus({ preventScroll: true });
              }}>Dismiss</button>
            </aside>
            {content}
          </div>
        </section>, target);
    }

    return (
      <section id={id} className={`${styles.shell} ${sectioned ? styles.sectioned : ""}`} aria-labelledby={`${id}-title`}>
        <div className={styles.layout}>
          <aside className={styles.side}>
            <h2 id={`${id}-title`} className={styles.heading}><em>Tell Trung about</em> Your trip</h2>
            <div className={styles.personal}>
              <div className={styles.portrait}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/trung-le.webp" alt="Trung Le, your trip planner" width={960} height={1280} loading="lazy" />
              </div>
              <div>
                <p className={styles.kicker}>Trung Le &nbsp;|&nbsp; Trip planner</p>
                <p>Trung plans your trip. An experienced tour leader guides your group in Vietnam.</p>
              </div>
            </div>
          </aside>
          {content}
        </div>
      </section>
    );
  }

  if (status === "success" && thanks) {
    const pdf = itineraryPdfForTrip(thanks.trip, typeof window === "undefined" ? "" : window.location.pathname, thanks.timing);
    return display(
      <div role="status" aria-live="polite">
        <div className={styles.thanks}>
          <h2 className={styles.title}>Thanks, {thanks.firstName}. Trung has your details.</h2>
          <p className={styles.lead}>
            {thanks.emailStatus === "sent"
              ? "Watch for a note from Trung with the next Q&A."
              : "Your details are saved. You can still use the links below."}
          </p>
          {thanks.session && (
            <div className={styles.sessionCard}>
              <p className={styles.when}>{formatQaDate(thanks.session)}</p>
              <p className={styles.meta}>{formatQaTimeRange(thanks.session)} · 45 minutes · Google Meet</p>
              <div className={styles.actions}>
                <a className={styles.primary} href={thanks.session.meetUrl} target="_blank" rel="noopener noreferrer">Join a free online Q&amp;A</a>
                <a className={styles.calendar} href={googleCalendarUrl(thanks.session)} target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>
              </div>
            </div>
          )}
          {pdf && <p className={styles.lead}><a className={styles.calendar} href={pdf.href} target="_blank" rel="noopener noreferrer">{pdf.label}</a></p>}
          <p className={styles.lead}><a className={styles.calendar} href="/qa">See every upcoming Q&amp;A session</a></p>
        </div>
      </div>
    );
  }

  return display(
    <form className={styles.form} onSubmit={event => { void submit(event); }}>
      {!open && <div className={styles.prompt}>
        <p className={styles.kicker}>Optional Q&amp;A details</p>
        <h3 className={styles.title}>Want a reminder and a chance to send Trung your question?</h3>
      </div>}
      <fieldset className={styles.group}>
        <legend>Which trip?</legend>
        {qaTripChoices.map(choice => (
          <label key={choice.id} className={styles.choice}>
            <input type="radio" name="trip" value={choice.id} checked={trip === choice.id}
              onChange={() => { setTrip(choice.id); setTiming("not_sure"); }} />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.group}>
        <legend>What interests you most?</legend>
        <p className={styles.help}>Choose as many as you like.</p>
        <div className={styles.interests}>
          {qaInterestOptions.map(option => (
            <label key={option} className={styles.choice}>
              <input type="checkbox" name="interests" value={option} checked={interests.includes(option)}
                onChange={() => setInterests(current => current.includes(option)
                  ? current.filter(item => item !== option) : [...current, option])} />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className={styles.group}>
        <legend>When would you like to travel?</legend>
        <label className={styles.choice}>
          <input type="radio" name="timing" value="not_sure" checked={timing === "not_sure"} onChange={() => setTiming("not_sure")} />
          <span>Flexible / still deciding</span>
        </label>
        {departures.length > 0 && <div className={styles.years}>
          {Array.from(new Set(departures.map(item => item.value.slice(0, 4)))).map(year => (
            <div key={year} role="group" aria-label={`${year} departures`}>
              <h4>{year}</h4>
              {departures.filter(item => item.value.startsWith(year)).map(item => (
                <label key={item.value} className={styles.choice}>
                  <input type="radio" name="timing" value={item.value} checked={timing === item.value}
                    aria-label={item.label} onChange={() => setTiming(item.value)} />
                  <span>{item.label.replace(`, ${year}`, "")}</span>
                </label>
              ))}
            </div>
          ))}
        </div>}
      </fieldset>
      <fieldset className={styles.group}>
        <legend>How many people, including you?</legend>
        <div className={styles.party}>
          {qaPartyChoices.map(choice => (
            <label key={choice.id}>
              <input type="radio" name="partySize" value={choice.id} required checked={partySize === choice.id}
                onChange={() => setPartySize(choice.id)} />
              <span>{choice.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <h3 className={styles.title}>Your contact details</h3>
      <label className={styles.field}>Full name
        <input name="fullName" autoComplete="name" required maxLength={121} value={contact.fullName}
          onChange={e => setContact({ ...contact, fullName: e.target.value })} />
      </label>
      <label className={styles.field}>Email
        <input name="email" type="email" autoComplete="email" required maxLength={180} value={contact.email}
          onChange={e => setContact({ ...contact, email: e.target.value })} />
        <span className={styles.help}>For trip details and your Q&amp;A reminder</span>
      </label>
      <label className={styles.field}>
        <span>Phone <span className={styles.optional}>(optional)</span></span>
        <input name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} value={contact.phone}
          onChange={e => setContact({ ...contact, phone: e.target.value })} />
        <span className={styles.help}>Optional, if you’d like Trung to text you</span>
      </label>
      <label className={styles.field}>
        <span>Question for Trung <span className={styles.optional}>(optional)</span></span>
        <textarea name="question" maxLength={1000} rows={4} value={contact.question}
          onChange={e => setContact({ ...contact, question: e.target.value })} />
      </label>
      <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className={styles.check}>
        <input type="checkbox" name="smsConsent" checked={contact.smsConsent}
          onChange={e => setContact({ ...contact, smsConsent: e.target.checked })} />
        <span>{qaSmsConsentText}</span>
      </label>
      <label className={styles.check}>
        <input type="checkbox" name="newsletterConsent" checked={contact.newsletterConsent}
          onChange={e => setContact({ ...contact, newsletterConsent: e.target.checked })} />
        <span>{qaNewsletterConsentText}</span>
      </label>
      <div ref={widget} className={styles.turnstile} />
      {(error || verificationError) && <p role="alert" className={styles.error}>{error || verificationError}</p>}
      <button className={styles.primary} disabled={status === "saving" || !token}>
        {status === "saving" ? "Saving your details..." : "Send my details"}
      </button>
      <p className={styles.help}>Trung reads every one himself.</p>
    </form>
  );
}

