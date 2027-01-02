"use client";

import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { IntakePlacement } from "./qa-intake-section";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { QaVerification } from "./qa-verification";
import { QaPhotoBite } from "./qa-photo-bite";
import { useQaDraft, validContact } from "./use-qa-draft";
import { attributionFromSearch } from "@/lib/trip-guide";
import { isMeasuredLeadStatus, leadCustomData, metaLeadEventId } from "@/lib/meta-pixel";
import { trackMetaLead } from "./meta-pixel";
import {
  departuresForTrip,
  firstNameFromFullName,
  itineraryPdfForTrip,
  isValidOptionalPhone,
  leadPhoneMessage,
  qaInterestOptions,
  qaNewsletterConsentText,
  qaPartyChoices,
  qaSmsConsentText,
  qaTextNumber,
  reminderDueAt,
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

const steps = ["Contact details", "Itinerary", "Travel plans", "Interests", "Reminders"] as const;
const lastStep = steps.length - 1;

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
  const [contact, setContact] = useState({ fullName: "", email: "", phone: "", question: "", newsletterConsent: false });
  const [verifiedScope, setVerifiedScope] = useState("");
  const [textChoice, setTextChoice] = useState("");
  const [step, setStep] = useState(0);
  const [pickedTrip, setPickedTrip] = useState(false);
  const [draftToken, setDraftToken] = useState("");
  const [retry, setRetry] = useState(0);
  const [starting, setStarting] = useState(false);
  const trap = useRef<HTMLInputElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const focusNext = useRef(false);
  const leadTracked = useRef(false);
  const [token, setToken] = useState("");
  const [trip, setTrip] = useState<QaIntakeTrip>(defaultTrip);
  const [interests, setInterests] = useState<QaInterest[]>([]);
  const [timing, setTiming] = useState("not_sure");
  const [partySize, setPartySize] = useState<QaPartySize | "">("");
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [error, setError] = useState("");
  const [thanks, setThanks] = useState<{ firstName: string; emailStatus: string; trip: QaIntakeTrip; timing: string; session?: QaSession } | null>(null);

  if (seed !== sessionDate) {
    setSeed(sessionDate);
    setTextChoice("");
    setVerifiedScope("");
    setToken("");
    setDraftToken("");
    setError("");
    if (open && trip !== open.session.trip) {
      setTrip(open.session.trip);
      setTiming("not_sure");
    }
    if (status === "success" && open && thanks?.session?.date !== sessionDate) {
      setStep(0);
      setPickedTrip(false);
      setContact({ fullName: "", email: "", phone: "", question: "", newsletterConsent: false });
      setInterests([]);
      setPartySize("");
      setTiming("not_sure");
      setStatus("idle");
      setThanks(null);
    }
  }

  const smsPhone = qaTextNumber(contact.phone);
  const smsSession = step === lastStep && smsPhone ? sessionForIntake(trip, sessionDate || undefined) : undefined;
  const smsDate = smsSession?.date ?? "";
  const smsDue = smsSession ? +reminderDueAt(smsSession) : 0;
  const smsScope = smsDate ? smsDate + "/" + smsPhone : "";
  const smsReady = Boolean(smsScope) && verifiedScope === smsScope;
  useEffect(() => {
    if (!smsScope || Date.now() >= smsDue) return;
    let active = true;
    void fetch("/api/qa-intake", { cache: "no-store" })
      .then(res => res.ok ? res.json() as Promise<{ smsReady?: boolean }> : null)
      .then(data => { if (active && data?.smsReady === true && Date.now() < smsDue) setVerifiedScope(smsScope); })
      .catch(() => { /* Email signup stays available when texting is offline. */ });
    return () => { active = false; };
  }, [smsScope, smsDue]);

  const departures = useMemo(() => departuresForTrip(trip), [trip]);
  const draft = useQaDraft({
    fullName: contact.fullName, email: contact.email, phone: contact.phone, question: contact.question,
    trip: pickedTrip || open || defaultTrip !== "undecided" ? trip : "",
    interests, timing: partySize || timing !== "not_sure" ? timing : "", partySize, sessionDate,
  }, draftToken, trap, status === "idle");

  useEffect(() => {
    if (!focusNext.current || !progress.current) return;
    focusNext.current = false;
    progress.current.focus({ preventScroll: true });
    progress.current.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step, status]);

  function move(next: number) {
    setVerifiedScope("");
    setTextChoice("");
    setError("");
    setToken("");
    setDraftToken("");
    focusNext.current = true;
    setStep(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "idle") return;
    if (step === 0) {
      if (!validContact(contact.fullName, contact.email)) { setError("Enter your name and a valid email address."); return; }
      if (!isValidOptionalPhone(contact.phone)) { setError(leadPhoneMessage); return; }
      if (starting) return;
      if (!draft.started && !draftToken && !draft.failed) { setError("Please complete the human verification."); return; }
      // Send the first snapshot immediately, even if the visitor moves on
      // before the automatic save timer runs.
      if (!draft.started && !draft.failed) {
        setStarting(true);
        const saved = await draft.flush();
        setStarting(false);
        if (!saved && !trap.current?.value) return;
      } else {
        void draft.flush();
      }
      move(1);
      return;
    }
    if (step === 3) { void draft.flush(); move(lastStep); return; }
    if (step !== lastStep) return;
    if (!token) { setError("Please complete the human verification."); return; }
    if (!partySize) { move(2); return; }
    const phone = contact.phone.trim();
    if (!isValidOptionalPhone(phone)) { setError(leadPhoneMessage); return; }
    const submissionId = draft.submissionId();
    setStatus("saving"); setError("");
    try {
      const response = await fetch("/api/qa-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: contact.fullName.trim(),
          email: contact.email.trim(),
          phone,
          trip,
          interests,
          timing,
          partySize,
          question: contact.question,
          ...(smsReady && smsScope && textChoice === smsScope ? { smsConsent: true, smsSessionDate: smsDate } : {}),
          newsletterConsent: contact.newsletterConsent,
          pagePath: window.location.pathname,
          sessionDate,
          submissionId,
          turnstileToken: token,
          website: trap.current?.value || "",
          attribution: attributionFromSearch(window.location.search),
        }),
      });
      const result = await response.json() as { error?: string; emailStatus?: string; firstName?: string; trip?: QaIntakeTrip; sessionDate?: string };
      if (!response.ok) throw new Error(result.error || "We could not save your details. Please try again.");
      const eventId = metaLeadEventId(submissionId);
      if (isMeasuredLeadStatus(response.status) && eventId && !leadTracked.current) {
        leadTracked.current = true;
        try { trackMetaLead(eventId, leadCustomData()); } catch { /* Confirmation does not depend on the pixel. */ }
      }
      const savedTrip = result.trip ?? trip;
      setThanks({
        firstName: result.firstName || firstNameFromFullName(contact.fullName),
        emailStatus: result.emailStatus ?? "",
        trip: savedTrip,
        timing,
        session: sessionForIntake(savedTrip, result.sessionDate || sessionDate),
      });
      draft.clear();
      focusNext.current = true;
      leadTracked.current = false;
      setStatus("success");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We could not save your details. Please try again.");
      setStatus("idle");
      setToken("");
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
            <h2 id={`${id}-title`} className={styles.heading}><em>Tell Trung</em> YOUR IDEAS</h2>
            <div className={styles.personal}>
              <div className={styles.portrait}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/travel/trung-north-planner.webp" alt="Trung Le, your trip planner" width={1440} height={1080} loading="lazy" />
                <QaPhotoBite />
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
      <div role="status" aria-live="polite" ref={progress} tabIndex={-1} className={styles.stepTop}>
        <div className={styles.thanks}>
          <h2 className={styles.title}>Thanks, {thanks.firstName}. Trung has your details.</h2>
          {thanks.trip === "pandaw" ? (
            <p className={styles.lead}><a className={styles.calendar} href="/pandaw-river-cruises">Explore Pandaw river cruises</a></p>
          ) : <p className={styles.lead}>
            {thanks.emailStatus === "sent"
              ? "Watch for a note from Trung with the next Q&A."
              : "Your details are saved. You can still use the links below."}
          </p>}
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
          {thanks.trip !== "pandaw" && <p className={styles.lead}><a className={styles.calendar} href="/qa">See every upcoming Q&amp;A session</a></p>}
        </div>
      </div>
    );
  }

  return display(
    <form className={styles.form} onSubmit={event => { void submit(event); }}>
      <div className={styles.stepTop} ref={progress} tabIndex={-1}>
        <div className={styles.stepLine} aria-live="polite" aria-atomic="true">
          <span className={styles.kicker}>Step {step + 1} of {steps.length}</span>
          <span>{step === lastStep && trip === "pandaw" ? "Confirmation" : steps[step]}</span>
        </div>
        <progress aria-label="Trip inquiry progress" value={step + 1} max={steps.length} />
      </div>
      <div hidden aria-hidden="true"><label>Website<input ref={trap} name="website" tabIndex={-1} autoComplete="off" /></label></div>

      {step === 0 && <>
        {!open && <h3 className={styles.title}>How can I contact you?</h3>}
        <p className={`${styles.notice} ${styles.privacyNotice}`}>
          <a href="/privacy#qa" target="_blank" rel="noopener noreferrer">Privacy policy</a>{" "}
          We save your answers as you go and may email you even if you don’t finish.
        </p>
        <label className={styles.field}>Full name
          <input name="fullName" readOnly={starting} autoComplete="name" required maxLength={121} value={contact.fullName}
            onChange={e => setContact({ ...contact, fullName: e.target.value })} />
        </label>
        <label className={styles.field}>Email
          <input name="email" readOnly={starting} type="email" autoComplete="email" required maxLength={180} value={contact.email}
            onChange={e => setContact({ ...contact, email: e.target.value })} />
        </label>
        <label className={styles.field}>
          <span>Phone <span className={styles.optional}>(optional)</span></span>
          <input name="phone" readOnly={starting} type="tel" autoComplete="tel" inputMode="tel" maxLength={40} value={contact.phone}
            onChange={e => setContact({ ...contact, phone: e.target.value })} />
        </label>
        {draft.started
          ? <p role="status" className={styles.saved}>Your answers save automatically.</p>
          : <QaVerification key={`draft-${retry}`} action="qa_draft" onToken={setDraftToken} />}
      </>}

      {step === 1 && <fieldset className={styles.group}>
        <legend>Which trip?</legend>
        <div className={styles.trips}>
          {qaTripChoices.map(choice => (
            <button key={choice.id} type="button" name="trip" value={choice.id}
              aria-pressed={trip === choice.id && (trip !== "undecided" || pickedTrip)}
              onClick={() => {
                // A cruise inquiry has no Q&A date. Leave any selected session without losing the draft.
                if (choice.id === "pandaw" && open) flow?.setActive(null);
                if (choice.id !== trip) setTiming("not_sure");
                setTrip(choice.id);
                setPickedTrip(true);
                move(2);
              }}>
              {choice.label} <ArrowRight aria-hidden="true" size={20} />
            </button>
          ))}
        </div>
      </fieldset>}

      {step === 2 && <>
        <label className={styles.field}>
          <span className={styles.title}>When would you like to travel?</span>
          <select name="timing" value={timing} onChange={e => setTiming(e.target.value)}>
            <option value="not_sure">Flexible / still deciding</option>
            {!departures.length && <>
              <option value="2027">2027</option>
              <option value="2028">2028</option>
              <option value="later">2029 or later</option>
            </>}
            {Array.from(new Set(departures.map(item => item.value.slice(0, 4)))).map(year => (
              <optgroup key={year} label={year}>
                {departures.filter(item => item.value.startsWith(year)).map(item => (
                  <option key={item.value} value={item.value}>{item.label.replace(/([A-Z][a-z]{2})[a-z]+/g, "$1")}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <fieldset className={styles.group}>
          <legend>How many people, including you?</legend>
          <p className={styles.help}>Choose your group size to continue.</p>
          <div className={styles.party}>
            {qaPartyChoices.map(choice => (
              <button type="button" key={choice.id} name="partySize" value={choice.id} aria-pressed={partySize === choice.id}
                onClick={() => { setPartySize(choice.id); move(3); }}>{choice.label}</button>
            ))}
          </div>
        </fieldset>
      </>}

      {step === 3 && <>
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
        <label className={styles.field}>
          <span>Question for Trung <span className={styles.optional}>(optional)</span></span>
          <textarea name="question" maxLength={1000} rows={3} value={contact.question}
            onChange={e => setContact({ ...contact, question: e.target.value })} />
        </label>
      </>}

      {step === lastStep && <>
        {trip === "pandaw" ? <>
          <h3 className={styles.title}>Your Pandaw river cruise inquiry</h3>
          <p className={styles.notice}>I’ll send a confirmation to <strong>{contact.email}</strong>.</p>
        </> : <>
          <h3 className={styles.title}>Your Q&amp;A reminder</h3>
          <p className={styles.notice}>I’ll send the session details to <strong>{contact.email}</strong>.</p>
        </>}
        {smsReady && smsScope && smsSession && <label className={styles.check}>
          <input type="checkbox" name="smsConsent" checked={textChoice === smsScope} disabled={status === "saving"}
            onChange={e => setTextChoice(e.target.checked ? smsScope : "")} />
          <span>{formatQaDate(smsSession)} · {contact.phone.trim()}<br />{qaSmsConsentText}</span>
        </label>}
        <label className={styles.check}>
          <input type="checkbox" name="newsletterConsent" checked={contact.newsletterConsent} disabled={status === "saving"}
            onChange={e => setContact({ ...contact, newsletterConsent: e.target.checked })} />
          <span>{qaNewsletterConsentText}</span>
        </label>
        {status === "idle" && <QaVerification key="final" action="qa_intake" onToken={setToken} />}
      </>}

      {error && !(error === "Please complete the human verification." && (draftToken || token || (step === 0 && draft.started))) && <p role="alert" className={styles.error}>{error}</p>}
      {draft.failed && <p role="status" className={styles.help}>We couldn’t save your latest changes automatically. You can still finish the form.{" "}
        {step === 0 && !draft.started && <button type="button" className={styles.calendar}
          onClick={() => { setDraftToken(""); setRetry(n => n + 1); }}>Retry</button>}
      </p>}
      <div className={styles.controls}>
        {step > 0 && <button type="button" className={styles.back} disabled={status === "saving"} onClick={() => move(step - 1)}>
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </button>}
        {(step === 0 || step === 3) && <button className={styles.primary} type="submit" disabled={starting}>
          {starting ? "Saving…" : "Continue"} <ArrowRight size={19} aria-hidden="true" />
        </button>}
        {step === lastStep && <button className={styles.primary} disabled={status === "saving" || !token} type="submit">
          {status === "saving" ? "Saving your details..." : "Send my details"}
        </button>}
      </div>
    </form>
  );
}
