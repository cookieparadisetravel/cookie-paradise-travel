"use client";

import { vietnamDepartures } from "@/lib/trip-availability";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Download, Loader2 } from "lucide-react";
import { loadTurnstileScript } from "./booking-dialog";
import { attributionFromSearch, leadCities, tripGuideUrl, retireeGuideUrl, retireeOfferId, leadPhonePattern, leadPhoneMessage } from "@/lib/trip-guide";
import { decemberCampaignAttribution, type DecemberCampaign } from "@/lib/december-campaign";
import { consultationBookingUrl } from "@/lib/consultation";
import { isMeasuredLeadStatus, leadCustomData, metaLeadEventId } from "@/lib/meta-pixel";
import { trackMetaLead } from "./meta-pixel";

export function TripGuideForm({ showCity = false, campaign }: { showCity?: boolean; campaign?: DecemberCampaign }) {
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const submissionId = useRef<string | null>(null);
  const leadTracked = useRef(false);
  const [token, setToken] = useState("");
  const [verificationError, setVerificationError] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [emailStatus, setEmailStatus] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void loadTurnstileScript().then(() => {
      if (!active || !widget.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAFFgsW7CiOEkimz7",
        action: "trip_guide", theme: "light", size: window.matchMedia("(max-width: 400px)").matches ? "compact" : "flexible",
        callback: value => { setToken(value); setVerificationError(""); },
        "expired-callback": () => setToken(""),
        "error-callback": () => { setToken(""); setVerificationError("Verification could not load. Please refresh or book a consultation below."); },
      });
    }).catch(() => { if (active) setVerificationError("Verification could not load. Please refresh or book a consultation below."); });
    return () => { active = false; if (widgetId.current) window.turnstile?.remove(widgetId.current); widgetId.current = null; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { setError("Please complete the human verification."); return; }
    const data = new FormData(event.currentTarget);
    submissionId.current ??= crypto.randomUUID();
    setStatus("saving"); setError("");
    try {
      const response = await fetch("/api/trip-guide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        fullName: data.get("fullName"), email: data.get("email"), phone: data.get("phone") || "", ...(showCity && data.get("city") ? { city: data.get("city") } : {}), timing: data.get("timing"),
        ...(campaign ? { offer: retireeOfferId, campaign } : {}),
        contactConsent: true, marketingConsent: campaign ? data.get("marketingConsent") === "on" : true, website: data.get("website") || "",
        turnstileToken: token, submissionId: submissionId.current, attribution: campaign ? decemberCampaignAttribution(window.location.search, campaign) : attributionFromSearch(window.location.search),
      }) });
      const result = await response.json() as { error?: string; emailStatus?: string };
      if (!response.ok) throw new Error(result.error || "We could not save your request. Please try again.");
      // 200 is the honeypot's quiet success. Only a saved guide request is 201, and that is the Lead.
      const eventId = metaLeadEventId(submissionId.current);
      if (isMeasuredLeadStatus(response.status) && eventId && !leadTracked.current) {
        leadTracked.current = true;
        try { trackMetaLead(eventId, leadCustomData(campaign)); } catch { /* The confirmation does not depend on the pixel. */ }
      }
      setEmailStatus(result.emailStatus ?? ""); setStatus("success");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We could not save your request. Please try again.");
      setStatus("idle"); setToken("");
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    }
  }

  const inputClass = "mt-1.5 min-h-12 w-full rounded-xl border border-[#d8ccbc] bg-white px-3 text-base text-[#38281e] outline-offset-2 focus:outline-2 focus:outline-[#87551f]";
  return <div id="get-guide" className="scroll-mt-6 rounded-[1.75rem] border border-[#e6d8c5] bg-[#fffcf7] p-6 text-[#38281e] shadow-2xl shadow-black/10 sm:p-8">
    {status === "success" ? <div role="status" aria-live="polite">
      <CheckCircle2 className="mb-5 h-10 w-10 text-[#6a733c]" aria-hidden="true" />
      <h2 className="font-serif text-3xl">Your Vietnam itinerary is ready</h2>
      <p className="mt-4 leading-7">Thanks—your inquiry has been saved. {emailStatus === "sent" ? "The itinerary and pricing PDF has been emailed to you." : emailStatus === "already_requested" ? "If you requested the itinerary before, use the links below to open it again or book a call." : "Use the download below now. Email delivery was not confirmed; Trung can help with any questions."}</p>
      {emailStatus !== "already_requested" && <p className="mt-3 leading-7">Trung will call you personally to talk through your trip and answer your questions.</p>}
      <a className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#593412] px-5 py-3 text-center font-bold text-white" href={campaign ? retireeGuideUrl : tripGuideUrl} target="_blank" rel="noopener noreferrer"><Download size={18} /> Open itinerary and pricing (PDF)</a>
      <a className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#593412] px-5 py-3 text-center font-bold" href={consultationBookingUrl} target="_blank" rel="noopener noreferrer">Book a free 30-minute call <ArrowRight size={18} /></a>
    </div> : <>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#84511e]">Start with the details</p>
      <h2 className="mt-3 font-serif text-3xl leading-tight">Get the itinerary and talk with Trung</h2>
      <p className="mt-3 text-sm leading-6 text-[#6c6055]">{campaign === "gift_for_parents" ? "Request the itinerary for your family. We’ll send the daily schedule, meals, and included experiences in one PDF." : campaign === "winter_escape" ? "Get the daily schedule, meals, and included experiences in one PDF." : "Get the daily schedule, meals and included experiences in one PDF."}</p>
      <form onSubmit={event => { void submit(event); }} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold">Full Name<input className={inputClass} name="fullName" autoComplete="name" required maxLength={121} /></label>
        <div className="rounded-xl border border-[#b58952] bg-[#f8f0e4] p-4">
          <label className="block text-base font-semibold">Your phone number <span className="font-normal">(required)</span><input className={inputClass} name="phone" type="tel" autoComplete="tel" inputMode="tel" required pattern={leadPhonePattern} title={leadPhoneMessage} aria-describedby="guide-phone-help" maxLength={40} /></label>
          <p id="guide-phone-help" className="mt-2 text-sm leading-6">{campaign === "gift_for_parents" ? "Trung will call you personally to talk about the trip for your parents." : "Trung will call you personally to answer your questions and help you plan."}</p>
        </div>
        <label className="block text-sm font-semibold">Email<input className={inputClass} name="email" type="email" autoComplete="email" required maxLength={180} /></label>
        <div className={`grid gap-4 ${showCity ? "sm:grid-cols-2" : ""}`}>{showCity && <label className="text-sm font-semibold">Your city{campaign && <span className="font-normal"> (optional)</span>}<select className={inputClass} name="city" defaultValue="" required={!campaign}><option value="" disabled={!campaign}>Select a city</option>{leadCities.map(city => <option key={city}>{city}</option>)}</select></label>}{campaign ? <div className="text-sm font-semibold">Your departure<p className="mt-2 font-normal">December 27, 2027–January 3, 2028</p><input type="hidden" name="timing" value="december_2027" /></div> : <label className="text-sm font-semibold">Travel interest<select className={inputClass} name="timing" defaultValue="not_sure" required>{vietnamDepartures.map(item => <option key={item.timing} value={item.timing}>{item.dateRange}</option>)}<option value="not_sure">I&apos;m still deciding</option><option value="future">A future departure</option></select></label>}</div>
        <div className="hidden" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        {campaign ? <>
          <p className="text-sm leading-6">By clicking “Send my itinerary,” you ask Trung at Cookie Paradise Travel Company to call you personally about this trip, email the itinerary, and send up to two consultation reminder emails. You can ask us to stop contacting you anytime.</p>
          <label className="flex items-start gap-3 text-sm leading-6"><input className="mt-1 h-5 w-5 shrink-0 accent-[#593412]" type="checkbox" name="marketingConsent" /><span>Also send me occasional Vietnam travel inspiration and future trip updates. Optional; unsubscribe anytime.</span></label>
        </> : <p className="text-sm leading-6">By clicking “Send my itinerary,” you ask Trung at Cookie Paradise Travel Company to call you personally about this trip, email you the itinerary PDF, follow up by email about this trip (including up to two consultation reminders if you haven&apos;t booked a call), and send occasional Vietnam travel inspiration and trip updates. You can ask us to stop calling or unsubscribe from emails anytime.</p>}
        <div ref={widget} className="min-h-[140px] max-w-full overflow-hidden min-[401px]:min-h-[65px]" />
        {(error || verificationError) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm leading-6 text-red-900">{error || verificationError}</p>}
        <button disabled={status === "saving" || !token} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#593412] px-4 py-3 font-bold text-white transition hover:bg-[#75481b] disabled:cursor-wait disabled:opacity-60">{status === "saving" ? <><Loader2 className="animate-spin" size={18} /> Saving your request...</> : <>Send my itinerary <ArrowRight size={18} /></>}</button>
        <p className="text-xs leading-5 text-[#6c6055]">No payment or booking obligation. Read our <a className="underline" href="/privacy">privacy policy</a>.</p>
      </form>
    </>}
  </div>;
}
