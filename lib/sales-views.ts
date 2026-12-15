import { edition, readingStyle } from "./travel-week.ts";
import { todayPanel, todayScript, todayStyle, type SavedSpace } from "./agent-today.ts";
import { type Agent, type Case, levels, stages } from "./sales-workspace.ts";
import { normalizeInquiryStage } from "./inquiry-stage.ts";

export function esc(value:unknown) {
  return String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
const style=`*{box-sizing:border-box}body{margin:0;background:#f8f6f0;color:#153b38;font:16px/1.52 system-ui,sans-serif}
header{background:#123d39;color:white}header>div,main{width:min(1080px,92%);margin:auto}header>div,.bar,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header>div{padding:19px 0}header a{color:white}main{padding:28px 0 80px}h1,h2,h3,p{margin:0 0 12px}h1,h2{font:normal 38px/1.18 Georgia,serif}h2{font-size:26px}
small,.label{font-size:13px;font-weight:600;color:#48615c}article,.panel{padding:22px;margin:15px 0;background:white;border:1px solid #d5e2db;border-radius:16px;overflow-wrap:anywhere}
input,select,textarea,button{font:inherit;padding:11px;border:1px solid #a2b9ae;border-radius:8px;color:#163a35;background:white;width:100%;min-width:0}
button,.tab{cursor:pointer;background:#155c53;color:white;font-weight:600;width:auto;padding:10px 16px;border:1px solid transparent;border-radius:10px;text-decoration:none}
button:hover,.tab:hover{background:#16453e;color:white}header button,.primary{background:#ffcc65;color:#173d39}
label{display:grid;gap:5px;font-weight:600;font-size:14px;min-width:0}label>*{font-size:16px;font-weight:400}form{margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(205px,100%),1fr));gap:14px;margin-bottom:14px}
a{color:#075a51}summary{cursor:pointer;color:#075a51;font-weight:650;padding:8px 0}details[open] summary{margin-bottom:10px}
.note{white-space:pre-wrap;background:#f1f5f0;padding:12px;border-radius:10px}.pill{background:#ffefcb;color:#75400a;border-radius:20px;padding:5px 13px;font-size:14px}
nav{justify-content:flex-start;margin:20px 0;gap:8px}.tab{color:#185750;background:#e6efea}.tab[aria-current=page]{background:#155c53;color:white}
.narrow{max-width:500px;margin:6vh auto}.narrow button{width:100%;margin:16px 0}.danger{color:#87260e;background:#fff3ea}
@media(max-width:540px){h1{font-size:31px}article,.panel{padding:16px}.tab{font-size:14px;padding:9px}header{font-size:14px}}`;
export function page(title:string,body:string,actions="",status=200,todayMode:"agent"|"owner-preview"|null=null) {
  const nonce=todayMode==="agent"?crypto.randomUUID():"";
  const media=todayMode?"img-src 'self' data: blob:; ":"img-src 'self'; ";
  const scripts=nonce?`script-src 'nonce-${nonce}'; connect-src 'self'; `:"";
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" type="image/png" sizes="64x64" href="/cookie-non-la.png" /><link rel="apple-touch-icon" sizes="256x256" href="/favicon.png?v=nonla" /><title>${esc(title)} · Cookie Paradise Travel</title><style>${style}${todayMode?todayStyle+readingStyle:""}</style></head>
    <body><header><div><strong>Cookie Paradise Travel Company</strong>${actions}</div></header><main>${body}</main>${nonce?`<script nonce="${nonce}">${todayScript}</script>`:""}</body></html>`,
    {status,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow",
    "X-Content-Type-Options":"nosniff","Content-Security-Policy":`default-src 'none'; ${media}${scripts}style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`}});
}
export function redirect(path:string) {
  return new Response(null,{status:303,headers:{Location:path,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}
export const field=(key:string,value:string)=>`<input type="hidden" name="${key}" value="${esc(value)}">`;
export const form=(action:string,body:string)=>`<form method="post">${field("action",action)}${body}</form>`;
export const entry=(label:string,key:string,value="",extra="")=>`<label>${label}<input name="${key}" value="${esc(value)}" ${extra}></label>`;
const option=(key:string,text:string,on:boolean)=>`<option value="${esc(key)}"${on?" selected":""}>${esc(text)}</option>`;
const readable=(s:string)=>s.replaceAll("_"," ").replace(/^./,v=>v.toUpperCase());
export function signIn(code=false,error=false) {
  const title=code?"Check your email":"Sales agent sign-in";
  return page(title,`<article class="narrow"><h1>${title}</h1>${error?'<p role="alert">That code is invalid or expired. Please try again or request another code.</p>':""}${code?
    `<p>If your account is active, enter the eight-digit code sent to your email. It expires in 10 minutes. Use this browser to finish signing in.</p>${form("verify",entry("Sign-in code","code","",'inputmode="numeric" maxlength="8" required autocomplete="one-time-code" pattern="[0-9]{8}"')+'<button>Sign in</button>')}<a href="/sales-agent">Request another code</a>`:
    `<p>Use the email address Trung registered for you.</p>${form("request",entry("Email address","email","",'type="email" maxlength="254" autocomplete="email" required')+'<button>Email me a sign-in code</button>')}<small>Access is limited to your assigned leads and bookings.</small>`}</article>`);
}
export function ownerView(agents:Agent[],rows:Case[],notice:string,mail:boolean) {
  const roster=agents.map(a=>`<article class="bar"><div><strong>${esc(a.name)}</strong> · ${a.enabled?"Active":"Disabled"}<br>${esc(a.email)} · ${esc(a.phone)}<br><small>${rows.filter(r=>r.agent===a.id).length} current assignments</small></div>
    ${a.enabled?`<a class="tab" href="/admin/sales-agents?preview=${encodeURIComponent(a.id)}" aria-label="View as agent · ${esc(a.name)}">View as agent</a>`:""}
    ${a.enabled?form("disable",field("id",a.id)+'<label><span><input style="width:auto" type="checkbox" required name="confirm" value="yes"> End access and unassign leads</span></label><button class="danger">Disable account</button>'):
      form("enable",field("id",a.id)+'<button>Restore access</button>')}</article>`).join("");
  return page("Sales agents",`<h1>Sales agents</h1><p>Only you can create accounts and assign records. New accounts start empty. No invitations are sent.</p>
    <p>Agent sign-in · <a href="/sales-agent">cookieparadisetravel.com/sales-agent</a></p>
    ${mail?"":'<p role="alert">Transactional email is unavailable. Sign-in codes cannot be delivered.</p>'}
    ${notice?`<p class="note" role="status">${esc(notice)}</p>`:""}
    <section class="panel"><h2>Create an account</h2>${form("create",`<div class="grid">${entry("Full name","name","","required maxlength=100")}${entry("Login email","email","","required type=email maxlength=254")}${entry("Phone","phone","","type=tel maxlength=40")}</div><button>Create agent account</button>`)}</section>
    ${roster}<h2>Lead and booking assignments</h2><p>Choose one agent per record. Assignments follow a lead into its linked booking. Bookings are read-only.</p>
    ${rows.map(r=>`<article><strong>${esc(r.name)}</strong> · ${esc(r.email)} · ${esc(readable(r.stage))} ${r.booking?"· Booking "+esc(r.booking):""}
    ${form("assign",field("id",r.id)+`<div class="bar"><label>Assigned to<select name="agent">${option("","Owner only",!r.agent)}${agents.filter(a=>a.enabled).map(a=>option(a.id,a.name+" · "+a.email,a.id===r.agent)).join("")}</select></label><button>Save assignment</button></div>`)}</article>`).join("")}`,
    '<a href="/admin/referrals">Back to Partnerships</a>');
}
type Note={sales_id:string; body:string; created_at:string};
function card(r:Case,notes:Note[],preview:boolean) {
  const stage=normalizeInquiryStage(r.stage);
  const canEdit=!preview && !r.booking && stages.includes(stage);
  const lock=r.locked?"readonly":"";
  const editForm=canEdit?`<details><summary>Edit lead or add a note</summary>
    ${form("save",field("id",r.id)+field("updated",r.updated)+`<div class="grid">${entry("Name","name",r.name,"required maxlength=120 "+lock)}${entry("Phone","phone",r.phone,"type=tel maxlength=40 "+lock)}
      <label>Stage<select name="stage">${stages.map(v=>option(v,readable(v),v===stage)).join("")}</select></label>
      <label>Interest<select name="interest">${levels.map(v=>option(v,v,v===r.interest)).join("")}</select></label></div>
      <div class="grid">${entry("Next action","next",r.action,"maxlength=400")}${entry("Follow-up date","due",r.due||"","type=date")}</div>
      <label>New note for you and Trung<textarea name="note" rows="3" maxlength="5000"></textarea></label>
      <p><small>Ask Trung for email corrections${r.locked?" or changes to this returning traveler’s contact details":""}. Keep payment and identity documents out of notes.</small></p><button>Save lead</button>`)}</details>`:"";
  const ownerUrl=r.booking?`/admin/inquiries/${r.booking}?section=overview`:
    r.guideId?`/admin/inquiries/guide/${encodeURIComponent(r.guideId)}`:"/admin/inquiries";
  return `<article><div class="bar"><h2>${esc(r.name)}</h2><span class="pill">${esc(readable(stage))}</span></div>
    <p>${esc(r.email)} ${r.phone?" · "+esc(r.phone):""}</p>
    ${r.booking?`<p>Departure · ${esc(r.departure)}<br>${r.signed?esc(r.signed)+" of "+esc(r.travelers)+" agreements signed":r.submitted?"Agreement sent":"Awaiting agreement"}${r.accepted?" · Company accepted":""}</p>`:
      `<p>Interest · ${esc(r.interest)}</p>${r.due||r.action?`<p class="note">${esc(r.due)} ${esc(r.action)}</p>`:""}`}
    ${editForm}${notes.length?`<details><summary>${preview?"Agent notes":"Your notes"} (${notes.length})</summary>${notes.map(n=>`<div class="note"><small>${esc(n.created_at.slice(0,10))} UTC</small><br>${esc(n.body)}</div>`).join("")}</details>`:""}
    ${preview?`<a href="${esc(ownerUrl)}">Open as owner</a>`:""}</article>`;
}
function weeklyReading() {
  if (!edition) return "";
  return `<section class="cpt-week" id="weekly-reading" aria-labelledby="weekly-heading">
    <div class="week-heading"><h2 id="weekly-heading">This week in travel</h2><span>Week of ${esc(edition.date)}</span></div>
    <div class="week-grid">${edition.cards.map(item=>`<article class="week-${item.key}">
      <span class="week-category">${esc(item.label)}</span>
      <h3>${esc(item.title)}</h3><p>${esc(item.summary)}</p>
      <p class="week-action">${esc(item.takeaway)}</p>
      <div><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Read ${esc(item.title)} at ${esc(item.source)} (opens in a new tab)">${esc(item.source)} <span aria-hidden="true">↗</span></a>
      <small>${esc(item.published)}</small></div>
    </article>`).join("")}</div>
  </section>`;
}

export function workspace(agent:Pick<Agent,"id"|"name"|"horizon">,rows:Case[],notes:Note[],today:string,tab:string,notice:string,mode:"agent"|"owner-preview"="agent",personal?:SavedSpace) {
  const preview=mode==="owner-preview";
  const base=preview?`/admin/sales-agents?preview=${encodeURIComponent(agent.id)}&amp;`:"/sales-agent?";
  const actions=preview?'<a href="/admin/sales-agents">Back to sales agents</a>':`<div class="bar"><span>${esc(agent.name)}</span>${form("logout","<button>Sign out</button>")}</div>`;
  const banner=preview?`<p class="note"><strong>Owner preview · ${esc(agent.name)}</strong><br>This view is read-only. Choose “Open as owner” to make changes under your own account.</p>`:"";
  const cutoff=new Date(Date.parse(today)+agent.horizon*86400000).toISOString().slice(0,10);
  const leads=rows.filter(r=>!r.booking),bookings=rows.filter(r=>r.booking);
  const views:Record<string,Case[]>={Today:leads.filter(r=>r.due?r.due<=cutoff:r.stage==="new"),Leads:leads,Bookings:bookings};
  if(!Object.hasOwn(views,tab)) tab="Today";
  return page(preview?agent.name+" · "+tab:tab,`${banner}${tab==="Today"?"":`<div class="label">${esc(agent.name)} · ${esc(today)} · Indiana</div><h1>${tab}</h1>`}
    <nav>${Object.entries(views).map(([key,list])=>`<a class="tab" href="${base}view=${key}" ${tab===key?'aria-current="page"':""}>${key} · ${list.length}</a>`).join("")}</nav>
    ${notice?`<p class="note" role="status">${esc(notice)}</p>`:""}
    ${tab==="Today"?`${todayPanel(agent,today,preview,personal,esc)}<div class="todo"><div class="bar"><h2>Today’s follow-ups</h2>${edition?'<a href="#weekly-reading">This week in travel ↓</a>':""}</div><p class="muted">New leads without a due date and follow-ups through ${cutoff}, including overdue items.</p></div>`:""}
    ${tab==="Today"&&!preview?`<details><summary>Follow-up settings</summary>${form("horizon",`<div class="bar"><label>Follow-ups<select name="days">${[0,3,7].map(n=>option(String(n),n?"Through the next "+n+" days":"Through today",n===agent.horizon)).join("")}</select></label><button>Save view</button></div>`)}</details>`:""}
    ${views[tab].map(r=>card(r,notes.filter(n=>n.sales_id===r.id),preview)).join("")||'<article>No matching assignments in this view.</article>'}
    ${tab==="Today"?weeklyReading():""}`,actions,200,tab==="Today"?mode:null);
}
