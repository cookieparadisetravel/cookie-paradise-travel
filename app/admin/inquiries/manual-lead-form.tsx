"use client";
import { useEffect, useRef, useState } from "react";
import { leadSourceOptions } from "@/lib/lead-source";
import { indianaDate } from "@/lib/inquiry-sales-types";
import { guideTimingLabel, leadTimings } from "@/lib/trip-guide";

export function ManualLeadForm() {
  const [open,setOpen] = useState(false), [busy,setBusy] = useState(false), [error,setError] = useState("");
  const [existing,setExisting] = useState("");
  const submission = useRef<string|null>(null), inFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open) dialog.current?.showModal();},[open]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setExisting("");
    const fields = new FormData(event.currentTarget);
    submission.current ??= crypto.randomUUID();
    const payload = {id:submission.current,name:fields.get("name"),email:fields.get("email"),phone:fields.get("phone"),source:fields.get("leadSource") === "Facebook" ? "manual_facebook" : "manual",leadSource:fields.get("leadSource"),timing:fields.get("timing"),note:fields.get("note"),nextAction:fields.get("nextAction"),followUpDate:fields.get("followUpDate") || null};
    try {
      const response = await fetch("/api/admin/inquiries/manual",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result = await response.json() as {error?:string;href?:string};
      if (!response.ok) {if(response.status===409) setExisting(result.href || ""); throw new Error(result.error || "Could not save lead.");}
      window.location.assign(result.href!);
    } catch (failure) {setError(failure instanceof Error ? failure.message : "Could not save lead.");}
    finally {inFlight.current=false;setBusy(false);}
  }
  return <>
    <button type="button" className="ws-button" onClick={()=>{setOpen(true);setError("");setExisting("");submission.current=null;}}>Add lead</button>
    {open && <dialog ref={dialog} aria-labelledby="manual-lead-title" onCancel={event=>{event.preventDefault();if(!busy)setOpen(false);}} className="fixed inset-0 z-50 m-0 h-full max-h-none w-full max-w-none overflow-y-auto bg-black/40 p-4 sm:p-8">
      <section className="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4"><h2 id="manual-lead-title" className="font-serif text-2xl font-bold">Add lead</h2><button type="button" disabled={busy} className="min-h-11 px-3 text-sm font-bold" onClick={()=>setOpen(false)}>Cancel</button></div>
        <p className="mt-2 text-sm leading-6">Save a contact and your next step. Enter an email address or phone number. This does not send emails or subscribe the contact to marketing.</p>
        <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold sm:col-span-2">Full name<input autoFocus required name="name" maxLength={121} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          <label className="text-sm font-bold">Phone (optional)<input type="tel" name="phone" maxLength={40} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          <label className="text-sm font-bold">Email (optional)<input type="email" name="email" maxLength={180} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          <label className="text-sm font-bold">Lead source<input required name="leadSource" defaultValue="Unknown" maxLength={120} list="manual-source-options" className="field-input mt-2 w-full font-normal" disabled={busy}/><datalist id="manual-source-options">{leadSourceOptions.map(source=><option key={source} value={source}/>)}</datalist></label>
          <label className="text-sm font-bold">Travel interest<select name="timing" defaultValue="not_sure" className="field-input mt-2 w-full font-normal" disabled={busy}>{leadTimings.map(timing=><option key={timing} value={timing}>{guideTimingLabel(timing)}</option>)}</select></label>
          <label className="text-sm font-bold sm:col-span-2">Private notes<textarea name="note" rows={4} maxLength={5000} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          <label className="text-sm font-bold">Next action<input name="nextAction" defaultValue="Call lead" maxLength={500} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          <label className="text-sm font-bold">Follow-up date (Indiana)<input type="date" name="followUpDate" defaultValue={indianaDate()} className="field-input mt-2 w-full font-normal" disabled={busy}/></label>
          {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900 sm:col-span-2">{error}{existing && <a className="ml-2 underline" href={existing}>Open existing inquiry</a>}</div>}
          <button disabled={busy} type="submit" className="min-h-11 rounded-full bg-[var(--gold)] px-5 text-sm font-bold disabled:opacity-50 sm:col-span-2">{busy ? "Saving…" : "Save lead"}</button>
        </form>
      </section>
    </dialog>}
  </>;
}
