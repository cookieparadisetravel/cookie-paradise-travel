"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function CoupleEditor({salesId,partnerName,candidates}:{salesId:string;partnerName?:string|null;candidates:{id:string;name:string;contact:string}[]}) {
  const router=useRouter(),[partnerId,setPartnerId]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  async function save() {
    if(busy)return;setBusy(true);setError("");
    try {
      const response=await fetch(`/api/admin/inquiries/sales/${salesId}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(partnerName?{action:"unlink_couple"}:{action:"link_couple",partnerId})});
      const result=await response.json() as {error?:string};if(!response.ok)throw new Error(result.error || "Could not update couple.");router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"Could not update couple.");}finally{setBusy(false);}
  }
  return <section className="mb-5 rounded-2xl border border-[var(--line)] bg-white p-5" aria-label="Couple grouping">
    <h2 className="text-lg font-bold">{partnerName ? "Couple · shared record" : "Group with a partner"}</h2>
    <p className="mt-2 text-sm">{partnerName ? "Both contacts, sources, private notes and follow-ups are shown below. Search either person's name, email or phone to find this record." : "Choose an existing lead to keep both contacts together. Each person's source and history are retained."}</p>
    <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();void save();}}>
      {!partnerName && <label className="text-sm font-bold">Partner lead<select className="field-input ml-3" required disabled={busy} value={partnerId} onChange={e=>setPartnerId(e.target.value)}><option value="">Choose a lead</option>{candidates.map(c=><option key={c.id} value={c.id}>{c.name} · {c.contact}</option>)}</select></label>}
      <button type="submit" disabled={busy} className="min-h-11 rounded-full border border-[var(--line)] px-4 text-sm font-bold disabled:opacity-50">{partnerName?"Ungroup contacts":"Group as a couple"}</button>
    </form>{error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
  </section>;
}
