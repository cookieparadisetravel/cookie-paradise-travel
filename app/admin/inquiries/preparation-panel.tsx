"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { flightStatusLabels, type FlightStatus } from "@/lib/booking-preparation";

type Traveler = {
  id: number; first_name: string; last_name: string; email: string; traveler_type: string;
  flight_status: FlightStatus; arrival_details: string; departure_details: string; notes: string; version: number;
  email_status: string | null; email_created_at: string | null; email_sent_at: string | null;
  preview: { subject: string; text: string; footer: string };
};
type Data = { travelers: Traveler[]; sendingEnabled: boolean; sendingNote: string };
const button = "min-h-11 rounded-full border border-[var(--line)] bg-white px-5 py-2 font-semibold hover:bg-[var(--cream)] disabled:opacity-50";
const field = "mt-2 block w-full rounded-lg border border-[var(--line)] bg-white p-3 text-base font-normal";
export function PreparationPanel({ inquiryId, mode }: { inquiryId: number; mode: "flights" | "preparation" }) {
  const endpoint = `/api/admin/inquiries/${inquiryId}/preparation`;
  const router = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ travelerId: number; operationId: string } | null>(null);
  async function refresh() {
    const response = await fetch(endpoint, { cache: "no-store" });
    const result = await response.json() as Data & { error?: string };
    if (!response.ok) throw new Error(result.error || "Unable to load travel preparation.");
    setData(result);
  }
  useEffect(() => {
    let active = true;
    fetch(endpoint, { cache: "no-store" }).then(async response => {
      const result = await response.json() as Data & { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load travel preparation.");
      if (active) setData(result);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [endpoint]);
  async function save(event: React.FormEvent<HTMLFormElement>, traveler: Traveler) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy(traveler.id); setError(""); setNotice("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        travelerId: traveler.id, status: values.get("status"), arrivalDetails: values.get("arrivalDetails"), departureDetails: values.get("departureDetails"), notes: values.get("notes"), version: traveler.version,
      }) });
      const result = await response.json() as Data & { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to save flights.");
      setNotice("Flight details saved. Booking progress has been updated.");
      await refresh(); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save flights."); }
    finally { setBusy(null); }
  }
  async function send(traveler: Traveler) {
    if (!preview || preview.travelerId !== traveler.id) return;
    setBusy(traveler.id); setError(""); setNotice("");
    try {
      const response = await fetch(`${endpoint}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ travelerId: traveler.id, operationId: preview.operationId, expectedEmail: traveler.email }) });
      const result = await response.json() as Data & { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to confirm email sending.");
      setPreview(null); setNotice(`Checklist queued for ${traveler.email}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Check email activity before trying again."); }
    finally { try { await refresh(); } catch { /* Preserve the send outcome. */ } setBusy(null); }
  }
  const date = (value: string) => new Date(value).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Indiana/Indianapolis" });
  return <section className="space-y-5">
    <div><h3 className="font-serif text-2xl font-bold">{mode === "flights" ? "Flights" : "Travel preparation checklist"}</h3>
      <p className="mt-2">{mode === "flights" ? "Keep arrival and return plans together for each traveler. Mark the itinerary checked after reviewing both directions against the trip dates." : "A practical checklist for each traveler, with e-visa coordination, flights, insurance and packing. Preview the email before sending."}</p>
      {mode === "preparation" && <p className="mt-2 text-sm text-[var(--muted-ink)]">Amazon recommendations can be added when your affiliate account and product links are ready. This version has no affiliate links.</p>}
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">{notice}</p>}
    {!data && !error && <p role="status">Loading travelers…</p>}
    {data && !data.travelers.length && <p className="rounded-xl border p-5">Add a traveler under Travelers & agreements first.</p>}
    {data?.travelers.map(traveler => <article className="rounded-xl border border-[var(--line)] bg-white p-5 sm:p-6" key={traveler.id}>
      <h4 className="text-xl font-bold">{traveler.first_name} {traveler.last_name}</h4>
      {mode === "flights" ? <form key={`${traveler.id}-${traveler.version}`} onSubmit={event => save(event, traveler)} className="mt-4 space-y-5">
        <label className="block font-semibold">Flight status<select className={field} name="status" defaultValue={traveler.flight_status} disabled={busy !== null}>{Object.entries(flightStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <div className="grid gap-5 lg:grid-cols-2"><label className="block font-semibold">Arrival in Vietnam<textarea className={field} name="arrivalDetails" rows={4} maxLength={2000} defaultValue={traveler.arrival_details} disabled={busy !== null} placeholder="Airline, flight number, airport, local arrival date and time; connections if relevant." /></label>
          <label className="block font-semibold">Departure from Vietnam<textarea className={field} name="departureDetails" rows={4} maxLength={2000} defaultValue={traveler.departure_details} disabled={busy !== null} placeholder="Airline, flight number, airport, local departure date and time; onward or return flights." /></label></div>
        <label className="block font-semibold">Planning notes<textarea className={field} name="notes" rows={3} maxLength={2000} defaultValue={traveler.notes} disabled={busy !== null} placeholder="Preferences, baggage, connections or next action. Keep passport details in the secure visa section." /></label>
        <button className={button} type="submit" disabled={busy !== null}>{busy === traveler.id ? "Saving…" : "Save flight details"}</button>
      </form> : <div className="mt-3 space-y-4">
        <p>{traveler.email || "No email recorded"}{traveler.traveler_type === "minor" ? " (parent or guardian)" : ""}</p>
        <p className="text-sm">{traveler.email_created_at ? `${traveler.email_status === "accepted" ? "Checklist queued" : traveler.email_status === "sending" ? "Send started — check MailerSend activity if still pending" : "Delivery unconfirmed — check MailerSend activity"} · ${date(traveler.email_sent_at || traveler.email_created_at)}` : "No checklist email sent yet."}</p>
        <button className={button} disabled={busy !== null} type="button" onClick={() => { setPreview({ travelerId: traveler.id, operationId: crypto.randomUUID() }); setError(""); setNotice(""); }}>Preview checklist email</button>
        {preview?.travelerId === traveler.id && <div className="rounded-xl border border-[var(--line)] p-4 sm:p-5">
          <p className="font-bold">To: {traveler.email || "No email recorded"}</p><p className="mt-1 font-bold">Subject: {traveler.preview.subject}</p>
          <div className="my-5 whitespace-pre-wrap rounded-lg bg-[var(--cream)] p-5 leading-7">{traveler.preview.text}</div>
          <div className="whitespace-pre-wrap border-t pt-4 text-sm leading-6">{traveler.preview.footer}</div>
          <p className="mt-5 text-sm">{data.sendingNote}</p>
          <div className="mt-4 flex flex-wrap gap-3"><button className={button + " bg-[var(--cream)]"} disabled={busy !== null || !data.sendingEnabled || !traveler.email} type="button" onClick={() => send(traveler)}>{busy === traveler.id ? "Sending…" : "Send checklist email"}</button><button className={button} disabled={busy !== null} type="button" onClick={() => setPreview(null)}>Close preview</button></div>
        </div>}
      </div>}
    </article>)}
  </section>;
}
