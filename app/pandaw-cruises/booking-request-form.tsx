"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";
import { leadPhoneMessage, leadPhonePattern } from "@/lib/trip-guide";
import { loadTurnstileScript } from "../components/booking-dialog";
import { cruises, pandawRequestAction } from "./cruises";
import styles from "./pandaw.module.css";

export function BookingRequestForm({ cruise, setCruise }: { cruise: string; setCruise: (id: string) => void }) {
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const pending = useRef(false);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [verificationError, setVerificationError] = useState(false);

  useEffect(() => {
    let active = true;
    void loadTurnstileScript().then(() => {
      if (!active || !widget.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAFFgsW7CiOEkimz7",
        action: pandawRequestAction, theme: "light",
        size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "flexible",
        callback: value => { setToken(value); setVerificationError(false); },
        "expired-callback": () => setToken(""),
        "error-callback": () => { setToken(""); setVerificationError(true); },
      });
    }).catch(() => { if (active) setVerificationError(true); });
    return () => {
      active = false;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !token) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    pending.current = true;
    setStatus("sending");
    setError("");
    try {
      const response = await fetch("/api/pandaw-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, token }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "We couldn’t send your request. Please try again.");
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
      setStatus("sent");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We couldn’t send your request. Please try again.");
      setStatus("idle");
      setToken("");
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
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
    <form onSubmit={event => { void submit(event); }} className={styles.requestAction}>
      <label className={styles.control}>Cruise
        <select name="cruise" value={cruise} onChange={event => setCruise(event.target.value)}>
          <option value="">I’m still deciding</option>
          {cruises.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <div className={styles.requestFields}>
        <label className={styles.control}>Full name<input name="name" autoComplete="name" maxLength={121} required /></label>
        <label className={styles.control}>Email<input name="email" type="email" autoComplete="email" maxLength={180} required /></label>
        <label className={styles.control}>Phone<input name="phone" type="tel" autoComplete="tel" pattern={leadPhonePattern} title={leadPhoneMessage} maxLength={40} required /></label>
        <label className={styles.control}>Travelers<input name="travelers" type="number" min={1} max={99} defaultValue={2} required /></label>
      </div>
      <label className={styles.control}>Preferred dates or travel window
        <input name="travelWindow" maxLength={120} placeholder="For example, February 2028 or flexible" required />
      </label>
      <label className={styles.control}>Questions or cabin preferences (optional)
        <textarea name="notes" rows={2} maxLength={1000} />
      </label>
      <div hidden><label>Website<input name="website" autoComplete="off" tabIndex={-1} /></label></div>
      <p className={styles.requestNote}>By sending this request, you’re asking Trung to contact you about your cruise. <a className="underline" href="/privacy">Privacy policy</a></p>
      <div ref={widget} className={styles.verification} aria-label="Human verification" />
      {error && <p className={styles.formError} role="alert">{error}</p>}
      {verificationError && <p className={styles.formError} role="alert">Verification could not load. Refresh the page or <a className="underline" href={consultationBookingUrl}>schedule a call with Trung</a>.</p>}
      <button className={styles.button} type="submit" disabled={status === "sending" || !token}>
        {status === "sending" ? "Sending request…" : "Send booking request"} <ArrowRight size={16} aria-hidden="true" />
      </button>
    </form>
  );
}
