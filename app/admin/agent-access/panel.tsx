"use client";
import { useEffect, useState } from "react";
const endpoint = "https://cookieparadisetravel.com/api/agent/mcp";
type Credential = {id:string;name:string;created_at:string;expires_at:string;revoked_at:string|null;last_used_at:string|null};
type Activity = {credential_id:string;tool:string;target:string;outcome:string;created_at:string};
export function AgentAccessPanel() {
  const [credentials,setCredentials]=useState<Credential[]>([]),[activity,setActivity]=useState<Activity[]>([]),[token,setToken]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[loaded,setLoaded]=useState(false);
  async function refresh() {
    const r=await fetch("/api/admin/agent-access",{cache:"no-store"});const d=await r.json() as {error?:string;credentials:Credential[];activity:Activity[];token?:string};
    if(!r.ok)throw new Error(d.error||"Could not load agent access.");
    setCredentials(d.credentials);setActivity(d.activity);setLoaded(true);
  }
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);
  async function change(action:"create"|"revoke",id?:string) {
    setBusy(true);setError("");setToken("");
    try {
      const r=await fetch("/api/admin/agent-access",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(action==="create"?{action,confirmAccess:confirm}:{action,id})});
      const d=await r.json() as {error?:string;credentials:Credential[];activity:Activity[];token?:string};if(!r.ok)throw new Error(d.error||"The change could not be saved.");
      if(d.token)setToken(d.token);setConfirm(false);await refresh();
    }catch(e){setError(e instanceof Error?e.message:"The change could not be saved.");}finally{setBusy(false);}
  }
  const active=credentials.some(c=>!c.revoked_at&&Date.parse(c.expires_at)>Date.now());
  return <div className="space-y-6">
    <section className="ws-flight-panel"><h2>What Grok can do</h2><p>Read inquiries, contact details, traveler names, booking and payment status, follow-ups, business notes, departure information, web prospects and welcome credits. Edit contact names and phone numbers, follow-ups, business notes, consultation status, inquiry stages and web prospects.</p><p className="mt-4"><strong>Owner-only:</strong> passport and visa information, identity documents, birth dates, private document links, invoice creation, booking activation, payments, financial changes and access settings. Notes mentioning passport or visa details are withheld.</p><p className="mt-4">Every tool operation is logged as Grok. A key expires after 90 days and can be revoked immediately. Creating a replacement key revokes the previous one.</p></section>
    <section className="ws-flight-panel"><h2>Connect Grok</h2><p className="mt-3">MCP server URL</p><code className="block break-all rounded bg-stone-100 p-3">{endpoint}</code><p className="mt-3">Transport: Streamable HTTP. Authentication: <code>Authorization: Bearer YOUR_KEY</code>. Add the key in Grok’s secret authorization/header setting, never in the URL. This connection does not use your owner login.</p>
      <label className="mt-6 flex items-start gap-3"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)} disabled={busy}/><span>Allow Grok to read and edit the workspace data listed above.</span></label>
      <button className="ws-button mt-4" disabled={!loaded||busy||!confirm} onClick={()=>change("create")}>{busy?"Saving…":active?"Replace Grok key":"Create Grok key"}</button>
      {token&&<div className="mt-6" role="status"><p><strong>Copy this key now. It is shown only once.</strong></p><textarea aria-label="New Grok API key" readOnly value={token} className="mt-3 w-full rounded border p-3 font-mono" rows={3}/><button className="ws-text-button mt-2" onClick={()=>setToken("")}>Hide key</button></div>}
      {error&&<p role="alert" className="mt-4 text-red-700">{error}</p>}
    </section>
    <section className="ws-flight-panel"><h2>Access history</h2>{!credentials.length?<p className="mt-3">{loaded?"No agent key has been created.":"Loading…"}</p>:credentials.map(c=><div key={c.id} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div><strong>{c.name}</strong><p>{c.revoked_at?"Revoked":Date.parse(c.expires_at)<=Date.now()?"Expired":"Active"} · Expires {new Date(c.expires_at).toLocaleDateString()}</p><p>Last used: {c.last_used_at?new Date(c.last_used_at).toLocaleString():"Never"}</p></div>{!c.revoked_at&&<button className="ws-text-button" disabled={busy} onClick={()=>change("revoke",c.id)}>Revoke access</button>}</div>)}</section>
    <section className="ws-flight-panel"><h2>Recent agent activity</h2><button className="ws-text-button mt-3" disabled={busy} onClick={()=>refresh().catch(e=>setError(e.message))}>Refresh activity</button>{!activity.length?<p className="mt-3">No agent activity yet.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left"><thead><tr><th>Time</th><th>Action</th><th>Record</th><th>Result</th></tr></thead><tbody>{activity.map((a,i)=><tr key={i}><td className="py-2 pr-4">{new Date(a.created_at).toLocaleString()}</td><td className="pr-4">{a.tool}</td><td className="pr-4">{a.target||"—"}</td><td>{a.outcome}</td></tr>)}</tbody></table></div>}</section>
  </div>;
}
