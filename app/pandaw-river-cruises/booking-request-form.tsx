"use client";

import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";
import { leadPhoneMessage, leadPhonePattern } from "@/lib/trip-guide";
import { IntakeActions, IntakeChoice, IntakeProgress } from "../components/intake-steps";
import { QaVerification } from "../components/qa-verification";
import ui from "../components/qa-intake-form.module.css";
import { cruises, pandawRequestAction } from "./cruises";
import styles from "./pandaw.module.css";

const steps = ["Contact details", "Cruise", "Travel plans", "Review"] as const;
const options = [...cruises, { id: "", title: "I’m still deciding" }];

export function BookingRequestForm({ cruise, setCruise }: { cruise: string; setCruise: (id: string) => void }) {
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState({ name: "", email: "", phone: "", travelers: "2", travelWindow: "", notes: "" });
  const trap = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const title = options.find(option => option.id === cruise)?.title;
  const last = step === steps.length - 1;

  function move(next: number) {
    setStep(next);
    setToken("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || step === 1) return;
    if (!last) { move(step + 1); return; }
    if (!token) return;
    pending.current = true;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/pandaw-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, cruise, website: trap.current?.value ?? "", token }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "We couldn’t send your request. Please try again.");
      setStatus("sent");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We couldn’t send your request. Please try again.");
      setStatus("idle");
      setToken("");
      setAttempt(n => n + 1);
    } finally {
      pending.current = false;
    }
  }

  if (status === "sent") return (
    <div className={styles.requestConfirmation} role="status" tabIndex={-1} ref={node => node?.focus()}>
      <CheckCircle2 size={24} aria-hidden="true" />
      <h3>Request sent to Trung</h3>
      <p>Trung will check your sailing options and follow up with you.</p>
    </div>
  );

  return (
    <form onSubmit={submit} className={`${ui.shell} ${ui.compact} ${ui.form}`} aria-labelledby="request-title">
      <IntakeProgress steps={steps} step={step} />
      <div hidden><label>Website<input ref={trap} name="website" autoComplete="off" tabIndex={-1} /></label></div>
      {step === 0 && <>
        <h3 className={ui.title}>Where can I reach you?</h3>
        {cruise && <p className={ui.summary}>{title}</p>}
        <label className={ui.field}>Full name
          <input name="name" autoComplete="name" maxLength={121} required pattern=".*\S.*"
            value={fields.name} onChange={e => setFields({ ...fields, name: e.target.value })} />
        </label>
        <label className={ui.field}>Email
          <input name="email" type="email" autoComplete="email" maxLength={180} required pattern=".+@.+\..+"
            value={fields.email} onChange={e => setFields({ ...fields, email: e.target.value })} />
        </label>
        <label className={ui.field}>Phone
          <input name="phone" type="tel" autoComplete="tel" pattern={leadPhonePattern} title={leadPhoneMessage}
            maxLength={40} required value={fields.phone} onChange={e => setFields({ ...fields, phone: e.target.value })} />
        </label>
      </>}
      {step === 1 && <fieldset className={ui.group}>
        <legend>Which cruise interests you?</legend>
        <p className={ui.help}>Choose a cruise to continue.</p>
        <div className={ui.trips}>
          {options.map(option => <IntakeChoice key={option.id} selected={Boolean(cruise) && option.id === cruise}
            onChoose={() => { setCruise(option.id); move(2); }}>{option.title}</IntakeChoice>)}
        </div>
      </fieldset>}
      {step === 2 && <>
        <p className={ui.summary}>{title}</p>
        <label className={ui.field}>Preferred dates or travel window
          <input name="travelWindow" maxLength={120} placeholder="February 2028 or flexible" required pattern=".*\S.*"
            value={fields.travelWindow} onChange={e => setFields({ ...fields, travelWindow: e.target.value })} />
        </label>
        <label className={ui.field}>How many travelers, including you?
          <input name="travelers" type="number" inputMode="numeric" min={1} max={99} required
            value={fields.travelers} onChange={e => setFields({ ...fields, travelers: e.target.value })} />
        </label>
      </>}
      {last && <>
        <p className={ui.summary}><strong>{title}</strong><br />
          {fields.travelWindow} · {fields.travelers} {Number(fields.travelers) === 1 ? "traveler" : "travelers"}<br />
          {fields.name} · {fields.email} · {fields.phone}</p>
        <label className={ui.field}><span>Questions or cabin preferences <span className={ui.optional}>(optional)</span></span>
          <textarea name="notes" rows={3} maxLength={1000} value={fields.notes} disabled={status === "sending"}
            onChange={e => setFields({ ...fields, notes: e.target.value })} />
        </label>
        <p className={ui.notice}>By sending this request, you’re asking Trung to contact you about your cruise.{" "}
          <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>
        <QaVerification key={attempt} action={pandawRequestAction} onToken={setToken} />
        {error && <p className={ui.error} role="alert">{error} You can also{" "}
          <a className="underline" href={consultationBookingUrl}>schedule a call with Trung</a>.</p>}
      </>}
      <IntakeActions back={step ? () => move(step - 1) : undefined} choice={step === 1}
        busy={status === "sending"} disabled={last && !token}
        label={last ? (status === "sending" ? "Sending request…" : "Send booking request") : undefined} />
    </form>
  );
}
