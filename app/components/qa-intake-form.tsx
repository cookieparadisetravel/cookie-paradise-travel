"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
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
  qaSubmitNotice,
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
  sessionDate = "",
  compact = false,
  hidePrompt = false,
}: {
  id?: string;
  defaultTrip?: QaIntakeTrip;
  sessionDate?: string;
  compact?: boolean;
  hidePrompt?: boolean;
}) {
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const submissionId = useRef<string | null>(null);
  const leadTracked = useRef(false);
  const [token, setToken] = useState("");
  const [trip, setTrip] = useState<QaIntakeTrip>(defaultTrip);
  const [tripSeed, setTripSeed] = useState(defaultTrip);
  const [interests, setInterests] = useState<QaInterest[]>([]);
  const [timing, setTiming] = useState("not_sure");
  const [partySize, setPartySize] = useState<QaPartySize | "">("");
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [error, setError] = useState("");
  const [verificationError, setVerificationError] = useState("");
  const [thanks, setThanks] = useState<{ firstName: string; emailStatus: string; trip: QaIntakeTrip; session?: QaSession } | null>(null);

  if (tripSeed !== defaultTrip) {
    setTripSeed(defaultTrip);
    setTrip(defaultTrip);
    setTiming("not_sure");
  }

  useEffect(() => {
    let active = true;
    void loadTurnstileScript().then(() => {
      if (!active || !widget.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAFFgsW7CiOEkimz7",
        action: "qa_intake", theme: "light", size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "flexible",
        callback: value => { setToken(value); setVerificationError(""); },
        "expired-callback": () => setToken(""),
        "error-callback": () => { setToken(""); setVerificationError("Verification could not load. Please refresh and try again."); },
      });
    }).catch(() => { if (active) setVerificationError("Verification could not load. Please refresh and try again."); });
    return () => { active = false; if (widgetId.current) window.turnstile?.remove(widgetId.current); widgetId.current = null; };
  }, [status]);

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
        session: sessionForIntake(savedTrip, result.sessionDate || sessionDate),
      });
      setStatus("success");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We could not save your details. Please try again.");
      setStatus("idle");
      setToken("");
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    }
  }

  if (status === "success" && thanks) {
    const pdf = itineraryPdfForTrip(thanks.trip, typeof window === "undefined" ? "" : window.location.pathname);
    return (
      <div id={id} className={`${styles.shell} ${compact ? styles.compact : ""}`} role="status" aria-live="polite">
        <div className={styles.thanks}>
          <h2 className={styles.title}>Thanks, {thanks.firstName}. Trung has your details.</h2>
          <p className={styles.lead}>
            {thanks.emailStatus === "sent"
              ? "A confirmation email is on its way with the trip details and your Q&A reminder."
              : "Your details are saved. Email delivery was not confirmed; you can still use the links below."}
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

  return (
    <div id={id} className={`${styles.shell} ${compact ? styles.compact : ""}`}>
      <div className={styles.layout}>
        {!compact && (
          <div className={styles.photoCol}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Existing local portrait of Trung. */}
            <img src="/trung-le.webp" alt="Trung Le, trip planner at Cookie Paradise Travel Company" width={960} height={1280} />
            <p className={styles.kicker}>Trip planner</p>
            <p className={styles.lead}>Trung Le plans these journeys. An experienced tour leader leads the group in Vietnam.</p>
          </div>
        )}
        <form className={styles.form} onSubmit={event => { void submit(event); }}>
          {!hidePrompt && <>
            <p className={styles.kicker}>Optional Q&amp;A details</p>
            <h2 className={styles.title}>Want a reminder and a chance to send Trung your question?</h2>
          </>}
          <fieldset className={styles.fieldset}>
            <legend>Which trip?</legend>
            <div className={styles.chips}>
              {qaTripChoices.map(choice => (
                <button key={choice.id} type="button" className={trip === choice.id ? styles.chipOn : styles.chip} aria-pressed={trip === choice.id} onClick={() => { setTrip(choice.id); setTiming("not_sure"); }}>{choice.label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className={styles.fieldset}>
            <legend>What interests you most?</legend>
            <div className={styles.chips}>
              {qaInterestOptions.map(option => {
                const on = interests.includes(option);
                return <button key={option} type="button" className={on ? styles.chipOn : styles.chip} aria-pressed={on} onClick={() => setInterests(current => on ? current.filter(item => item !== option) : [...current, option])}>{option}</button>;
              })}
            </div>
          </fieldset>
          <fieldset className={styles.fieldset}>
            <legend>When would you like to travel?</legend>
            <div className={styles.chips}>
              <button type="button" className={timing === "not_sure" ? styles.chipOn : styles.chip} aria-pressed={timing === "not_sure"} onClick={() => setTiming("not_sure")}>Flexible / still deciding</button>
              {departures.map(item => (
                <button key={item.value} type="button" className={timing === item.value ? styles.chipOn : styles.chip} aria-pressed={timing === item.value} onClick={() => setTiming(item.value)}>{item.label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className={styles.fieldset}>
            <legend>How many people, including you?</legend>
            <div className={styles.chips}>
              {qaPartyChoices.map(choice => (
                <button key={choice.id} type="button" className={partySize === choice.id ? styles.chipOn : styles.chip} aria-pressed={partySize === choice.id} onClick={() => setPartySize(choice.id)}>{choice.label}</button>
              ))}
            </div>
          </fieldset>
          <label className={styles.label}>Full name<input className={styles.input} name="fullName" autoComplete="name" required maxLength={121} /></label>
          <label className={styles.label}>Email<input className={styles.input} name="email" type="email" autoComplete="email" required maxLength={180} /><span className={styles.help}>For trip details and your Q&amp;A reminder</span></label>
          <label className={styles.label}>Phone <span className={styles.optional}>(optional)</span><input className={styles.input} name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} /><span className={styles.help}>Optional, if you’d like Trung to text you</span></label>
          <label className={styles.label}>Question for Trung <span className={styles.optional}>(optional)</span><textarea className={styles.textarea} name="question" maxLength={1000} rows={4} /></label>
          <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <label className={styles.check}><input type="checkbox" name="smsConsent" /><span>{qaSmsConsentText}</span></label>
          <label className={styles.check}><input type="checkbox" name="newsletterConsent" /><span>{qaNewsletterConsentText}</span></label>
          <p className={styles.notice}>{qaSubmitNotice} Read the <a href="/privacy">Privacy Policy</a>.</p>
          <div ref={widget} className={styles.turnstile} />
          {(error || verificationError) && <p role="alert" className={styles.error}>{error || verificationError}</p>}
          <button className={styles.primary} disabled={status === "saving" || !token}>{status === "saving" ? "Saving your details..." : "Send my details"}</button>
          <p className={styles.help}>Trung reads every one himself. No spam, no payment or booking.</p>
        </form>
      </div>
    </div>
  );
}
