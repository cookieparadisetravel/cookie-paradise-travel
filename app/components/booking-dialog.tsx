"use client";

import { vietnamDepartures, isVietnamDeparture, formatUsd } from "@/lib/trip-availability";
import { type FormEvent, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { ReferralBrand } from "./referral-brand";
import { automaticTravelerPriceCents } from "@/lib/trip-pricing";
import { consultationBookingUrl } from "@/lib/consultation";
import { IntakeActions, IntakeChoice, IntakeProgress } from "./intake-steps";
import { QaVerification } from "./qa-verification";
import ui from "./qa-intake-form.module.css";

// Keep the existing import available for the standalone trip guide.
export { loadTurnstileScript } from "./turnstile";

type Props = { triggerLabel: string; compact?: boolean; inverse?: boolean;
  bookingInvitationToken?: string; initialOpen?: boolean; includedMealsPackage?: boolean;
  initialContact?: { name: string; email: string; phone: string };
  initialTrip?: { departure: string; room: string; partySize: number; allMealsIncluded?: boolean; sellerOfTravelStateResident?: boolean; residenceState?: string };
};

const steps = ["Contact details", "Travel plans", "Room and meals", "Next steps", "Review"];
const invitationSteps = steps.filter(label => label !== "Next steps");

export function BookingDialog({ triggerLabel, compact = false, inverse = false, initialOpen = false, ...request }: Props) {
  const [open, setOpen] = useState(initialOpen);
  const triggerClasses = compact
    ? "inline-flex min-h-10 items-center justify-center rounded-full border border-white/35 bg-white px-3 text-[0.7rem] font-extrabold text-[var(--navy)] transition hover:bg-[var(--gold)] sm:px-5 sm:text-sm"
    : inverse
      ? "inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--orange)] px-7 text-sm font-extrabold text-[var(--gold)] shadow-lg transition hover:-translate-y-0.5 hover:bg-[var(--navy)]"
      : "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-7 text-sm font-extrabold text-[var(--orange)] shadow-lg shadow-black/15 transition hover:-translate-y-0.5 hover:bg-[#ffc56c]";

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className={triggerClasses}>
      {triggerLabel}{!compact && <ArrowRight className="h-4 w-4" />}
    </DialogTrigger>
    <DialogContent showCloseButton={false}
      className="max-h-[92dvh] gap-0 overflow-y-auto overscroll-contain rounded-[4px] border-0 bg-[#f7f4ee] p-0 sm:max-w-2xl">
      <BookingForm {...request} close={() => setOpen(false)} />
    </DialogContent>
  </Dialog>;
}

// Radix unmounts this form when closed. Keep answers within this one dialog.
function BookingForm({ bookingInvitationToken, initialContact, initialTrip, includedMealsPackage, close }:
  Pick<Props, "bookingInvitationToken" | "initialContact" | "initialTrip" | "includedMealsPackage"> & { close: () => void }) {
  const labels = bookingInvitationToken ? invitationSteps : steps;
  const [step, setStep] = useState(0);
  const last = step === labels.length - 1;
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [automationStatus, setAutomationStatus] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const pending = useRef(false);
  const trap = useRef<HTMLInputElement>(null);
  const [contact, setContact] = useState({
    firstName: initialContact?.name.trim().split(/\s+/)[0] || "",
    lastName: initialContact?.name.trim().split(/\s+/).slice(1).join(" ") || "",
    email: initialContact?.email || "", phone: initialContact?.phone || "",
  });
  const [departure, setDeparture] = useState(initialTrip?.departure && isVietnamDeparture(initialTrip.departure)
    ? initialTrip.departure : vietnamDepartures[0].departure);
  const [room, setRoom] = useState(initialTrip?.room === "private" ? "private" : "shared");
  const [partySize, setPartySize] = useState(initialTrip?.partySize || 1);
  const [mealUpgrade, setMealUpgrade] = useState(initialTrip?.allMealsIncluded ?? false);
  const [bookingIntent, setBookingIntent] = useState<"" | "ready_to_book" | "needs_information">(bookingInvitationToken ? "ready_to_book" : "");
  const [sellerOfTravelStateResident, setResident] = useState(Boolean(initialTrip?.sellerOfTravelStateResident));
  const [residenceState, setResidenceState] = useState(initialTrip?.residenceState || "");
  const [notes, setNotes] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const selected = vietnamDepartures.find(item => item.departure === departure);
  const included = includedMealsPackage || selected?.allMealsIncluded === true;
  const allMealsIncluded = included || mealUpgrade;
  const price = formatUsd(automaticTravelerPriceCents(room, allMealsIncluded) / 100);

  function move(next: number) {
    setTurnstileToken("");
    setError("");
    setStep(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (!last) {
      // A choice button is the only way forward on party size and intent.
      if (step === 0 || step === 2) move(step + 1);
      return;
    }
    if (!bookingIntent || !turnstileToken) return;
    const payload = {
      firstName: contact.firstName.trim(), lastName: contact.lastName.trim(),
      email: contact.email.trim(), phone: contact.phone.trim(),
      departure, room, partySize, allMealsIncluded, notes,
      website: trap.current?.value ?? "", turnstileToken, contactConsent: true,
      sellerOfTravelStateResident, residenceState: sellerOfTravelStateResident ? residenceState : "",
      marketingConsent, bookingIntent,
      ...(bookingInvitationToken ? { bookingInvitationToken } : {}),
    };
    pending.current = true;
    setStatus("saving");
    setError("");
    try {
      const response = await fetch("/api/booking-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null) as { error?: unknown; automationStatus?: unknown } | null;
      if (!response.ok) {
        const message = typeof result?.error === "string" ? result.error.trim() : "";
        throw new Error(message || "We couldn’t save your request. Please try again in a moment.");
      }
      setAutomationStatus(typeof result?.automationStatus === "string" ? result.automationStatus : null);
      setStatus("success");
    } catch (failure) {
      setError(failure instanceof Error && failure.message ? failure.message : "We couldn’t save your request. Please try again.");
      setTurnstileToken("");
      setAttempt(n => n + 1);
      setStatus("idle");
      pending.current = false;
    }
  }

  if (status === "success") return (
    <div className="p-8 text-center sm:p-12" role="status" tabIndex={-1} ref={node => node?.focus()}>
      <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--orange)]" />
      <DialogTitle className="mt-5 font-serif text-3xl">Your request is in.</DialogTitle>
      <DialogDescription className="mx-auto mt-3 max-w-md text-base leading-7 text-[var(--muted-ink)]">
        {bookingIntent === "needs_information"
          ? "Thanks. We’ve saved your inquiry. Use the button below to book a 30-minute Google Meet with Trung. No payment was collected and this is not a confirmed reservation."
          : automationStatus === "traveler_list_sent"
            ? "Check your email for a secure traveler-details link. After the traveler agreements are signed, we’ll email your payment link. Square will then send your invoice. No payment was collected by this form."
            : automationStatus === "agreements_sent"
              ? "Check your email for your secure Traveler Agreement. After you sign, we’ll email your payment link. Square will then send your invoice. No payment was collected by this form."
              : "Thanks. We’ve received your request. Trung will contact you with the next steps. No payment was collected, and your reservation is not yet confirmed."}
      </DialogDescription>
      {bookingIntent === "needs_information" ? (
        <div className="mt-7 flex flex-col items-center gap-3">
          <a
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-7 text-sm font-extrabold text-[var(--orange)] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#ffc56c] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--gold)]/45"
            href={consultationBookingUrl}
            rel="noreferrer"
            target="_blank"
          >
            Schedule a 30-minute call <ArrowRight className="h-4 w-4" />
          </a>
          <button className="rounded-full px-5 py-2 text-sm font-bold text-[var(--muted-ink)] underline" onClick={() => close()}>Close</button>
        </div>
      ) : (
        <button className="mt-7 rounded-full bg-[var(--navy)] px-6 py-3 text-sm font-bold text-white" onClick={() => close()}>Close</button>
      )}
    </div>
  );

  const action = bookingInvitationToken ? "Start my booking" : "Send my request";
  const saving = status === "saving";
  return <div className={`${ui.shell} ${ui.compact}`}>
    <DialogHeader className="relative mb-5 pr-10 text-left">
      <DialogClose className="absolute -right-2 -top-2 grid size-11 place-items-center" aria-label="Close request form">
        <X size={22} />
      </DialogClose>
      {step === 0 && <p className={ui.kicker}>Discover Southern Vietnam</p>}
      <DialogTitle className="text-3xl font-extrabold">{bookingInvitationToken ? "Complete your booking request" : "Request a seat"}</DialogTitle>
      <DialogDescription className={step === 0 ? ui.fine : "sr-only"}>No payment is collected here. Your seat is confirmed separately.</DialogDescription>
    </DialogHeader>
    <form className={ui.form} onSubmit={submit}>
      <IntakeProgress steps={labels} step={step} />
      <div hidden><label>Website<input ref={trap} name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {step === 0 && <>
        <ReferralBrand />
        <div className={ui.names}>
          <label className={ui.field}>First name
            <input name="firstName" autoComplete="given-name" required pattern=".*\S.*" maxLength={60}
              value={contact.firstName} onChange={e => setContact({ ...contact, firstName: e.target.value })} />
          </label>
          <label className={ui.field}>Last name
            <input name="lastName" autoComplete="family-name" required pattern=".*\S.*" maxLength={60}
              value={contact.lastName} onChange={e => setContact({ ...contact, lastName: e.target.value })} />
          </label>
        </div>
        <label className={ui.field}>Email
          <input name="email" type="email" autoComplete="email" required maxLength={180} pattern=".+@.+\..+"
            readOnly={Boolean(bookingInvitationToken)} value={contact.email} onChange={e => setContact({ ...contact, email: e.target.value })} />
        </label>
        <label className={ui.field}>Phone
          <input name="phone" type="tel" autoComplete="tel" required pattern=".*\S.*" maxLength={40}
            value={contact.phone} onChange={e => setContact({ ...contact, phone: e.target.value })} />
        </label>
        <label className={ui.check}>
          <input type="checkbox" name="sellerOfTravelStateResident" checked={sellerOfTravelStateResident} disabled={saving}
            onChange={e => { setResident(e.target.checked); if (!e.target.checked) setResidenceState(""); }} />
          <span>I live in California, Florida, Hawaii, Maryland, or Washington.</span>
        </label>
        {sellerOfTravelStateResident && <label className={ui.field}>State of residence
          <select name="residenceState" value={residenceState} onChange={e => setResidenceState(e.target.value)} required disabled={saving}>
            <option value="" disabled>Choose your state</option>
            <option value="CA">California</option><option value="FL">Florida</option><option value="HI">Hawaii</option>
            <option value="MD">Maryland</option><option value="WA">Washington</option>
          </select>
        </label>}
      </>}
      {step === 1 && <>
        {includedMealsPackage
          ? <p className={ui.summary}><strong>Departure</strong><br />{selected?.dateRange}</p>
          : <label className={ui.field}>Preferred departure
              <select name="departure" value={departure} onChange={e => setDeparture(e.target.value)} required>
                {vietnamDepartures.map(item => <option key={item.departure} value={item.departure}>{item.dateRange}</option>)}
              </select>
            </label>}
        <fieldset className={ui.group}>
          <legend>How many travelers, including you?</legend>
          <p className={ui.help}>Choose your group size to continue.</p>
          <div className={ui.party}>
            {[1,2,3,4,5,6,7,8].map(count => <button key={count} type="button" aria-pressed={partySize === count}
              onClick={() => { setPartySize(count); move(2); }}>{count}</button>)}
          </div>
        </fieldset>
      </>}
      {step === 2 && <>
        <label className={ui.field}>Room preference
          <select name="room" value={room} onChange={e => setRoom(e.target.value)} aria-describedby="room-preference-help">
            <option value="shared">Shared double/twin room</option>
            <option value="private">Private room (+$399 per traveler)</option>
          </select>
        </label>
        <p id="room-preference-help" className={ui.notice}>The $399 supplement applies only to travelers who want a room to themselves. Couples can choose a shared room with a queen bed or separate beds.</p>
        {included ? <p className={ui.notice}><strong>Your December package includes all meals.</strong></p>
          : <label className={ui.check}>
              <input type="checkbox" name="allMealsIncluded" checked={allMealsIncluded} onChange={e => setMealUpgrade(e.target.checked)} />
              <span><strong>Include all meals · +$125 per traveler</strong><br />Applies to everyone in this booking.</span>
            </label>}
        <p className={ui.summary} aria-live="polite"><strong>{price} per traveler</strong><br />
          {allMealsIncluded ? "All tour meals included" : "Meals listed in the itinerary included"} · {room === "private" ? "Private room" : "Shared room"}<br />International airfare extra.</p>
      </>}
      {step === 3 && <>
        <label className={ui.field}><span>Questions or notes <span className={ui.optional}>(optional)</span></span>
          <textarea name="notes" maxLength={1000} rows={2} value={notes} onChange={e => setNotes(e.target.value)} disabled={saving} />
          <span className={`${ui.fine} font-normal`}>Please leave out passport numbers, medical information and payment details.</span>
        </label>
      </>}
      {step === 3 && !bookingInvitationToken && <fieldset className={ui.group}>
        <legend>Are you ready to book and pay for the trip?</legend>
        <p className={ui.help}>Choose an option to continue.</p>
        <div className={ui.trips}>
          <IntakeChoice selected={bookingIntent === "ready_to_book"} onChoose={() => { setBookingIntent("ready_to_book"); move(4); }}>
            Yes, I am ready to book.<br /><span className="font-normal">We’ll email your next secure step. Trung reviews some requests first.</span>
          </IntakeChoice>
          <IntakeChoice selected={bookingIntent === "needs_information"} onChoose={() => { setBookingIntent("needs_information"); move(4); }}>
            No, I would like more information.<br /><span className="font-normal">Trung will follow up with you.</span>
          </IntakeChoice>
        </div>
      </fieldset>}
      {last && <>
        <p className={ui.summary}>
          <strong>{bookingIntent === "ready_to_book" ? "Booking request" : "Request for information"}</strong><br />
          {selected?.dateRange} · {partySize} {partySize === 1 ? "traveler" : "travelers"}<br />
          {room === "private" ? "Private room" : "Shared room"} · {allMealsIncluded ? "All meals" : "Itinerary meals"} · {price} per traveler<br />
          {contact.firstName} {contact.lastName} · {contact.email}{sellerOfTravelStateResident && ` · ${residenceState}`}
        </p>
        <label className={ui.check}>
          <input type="checkbox" name="marketingConsent" checked={marketingConsent} onChange={e => setMarketingConsent(e.target.checked)} disabled={saving} />
          <span>Email me occasional travel news and future trip announcements. <span className={ui.optional}>Optional. Unsubscribe anytime.</span></span>
        </label>
        <p className={ui.notice}>By clicking <strong>“{action},”</strong> I agree that Cookie Paradise Travel Company may contact me about this trip. No payment is collected here.{" "}
          <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>
        <QaVerification key={attempt} action="booking_inquiry" onToken={setTurnstileToken} />
        {error && <p className={ui.error} role="alert">{error}</p>}
      </>}
      <IntakeActions back={step ? () => move(step - 1) : undefined}
        choice={!last && (step === 1 || step === 3)} busy={saving} disabled={last && !turnstileToken}
        label={last ? (saving ? "Saving…" : action) : undefined} />
    </form>
  </div>;
}
