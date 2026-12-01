import { z } from "zod";
import { env } from "cloudflare:workers";
import { loadSalesProcesses, getSalesProcess, loadSalesNotes, saveSalesNote, saveSalesFollowUp, setSalesStage, markSalesConsultation, completeSalesConsultation } from "./inquiry-sales";
import { loadProspectDashboard, createProspect, updateProspect } from "./web-prospect-service";
import { createProspectSchema, updateProspectSchema } from "./web-prospects";
import { vietnamDepartures } from "./trip-availability.ts";
import { listCredits } from "./welcome-credit-service";
import type { AgentIdentity } from "./agent-access";

// Explicit field allowlists: new database columns never become agent-readable automatically.
const saleFields = ["id","guideId","bookingId","name","email","phone","stage","source","referralCode","timing","nextAction","followUpDate","consultationBookedAt","consultationStartsAt","consultationCompletedAt","createdAt","updatedAt"];
const prospectFields = ["id","source_url","source_host","title","excerpt","source_date","discovered_at","origin","target_year","person_name","travel_timing","party_size","contact_channel","fit","status","notes","next_action","follow_up_date","updated_at","version"];
const travelTerms = /passport|e[- ]?visa|visa[- /]information|date of birth|\bdob\b|nationality|citizenship/i;
const privatePayload = /cpt_agent_|Bearer\s|\/(?:start-booking|traveler-agreement|traveler-list|payment-preference|autopay-authorization)\//i;
const sensitiveText = new RegExp(`${travelTerms.source}|${privatePayload.source}`, "i");
export function safeAgentText(value: unknown) {
  return typeof value === "string" && sensitiveText.test(value) ? "[Private information withheld]" : value;
}
export function agentProjection(row: object, fields: string[]) {
  const input = row as Record<string, unknown>;
  return Object.fromEntries(fields.map(key => [key, safeAgentText(input[key] ?? null)]));
}
const text = (n: number) => z.string().trim().max(n);
const safeText = (n: number) => text(n).refine(v => !sensitiveText.test(v), "Do not include passport, visa, credentials or private document links.");
const saleId = z.string().regex(/^[gb]_[a-zA-Z0-9_-]{1,256}$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => { const d = new Date(v + "T12:00:00Z"); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v; });
const pageInput = z.object({ query: text(100).default(""), page: z.number().int().min(1).max(10000).default(1) }).strict();
const schemas = {
  list_inquiries: pageInput,
  get_inquiry: z.object({ id: saleId }).strict(),
  update_contact: z.object({ id: saleId, name: safeText(150).refine(v => v.length > 0), phone: z.string().trim().regex(/^\+?[0-9().\-\s]{7,40}$/) }).strict(),
  set_follow_up: z.object({ id: saleId, nextAction: safeText(500), dueDate: day.nullable() }).strict().refine(v => !v.dueDate || !!v.nextAction),
  set_inquiry_stage: z.object({ id: saleId, stage: z.enum(["new","considering","waitlist","closed"]) }).strict(),
  record_consultation: z.object({ id: saleId, status: z.enum(["booked","completed"]), startsAt: z.string().datetime().optional() }).strict(),
  add_note: z.object({ id: saleId, submissionId: z.string().uuid(), body: safeText(5000).refine(v => v.length > 0) }).strict(),
  list_prospects: pageInput,
  create_prospect: createProspectSchema,
  update_prospect: updateProspectSchema,
  list_departures: z.object({}).strict(),
  list_welcome_credits: z.object({ query: text(100).default("") }).strict(),
};
export type AgentTool = keyof typeof schemas;
export const agentToolNames = Object.keys(schemas) as AgentTool[];
const str = { type: "string" };
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
const idProp = { id: { type: "string", description: "Sales inquiry ID returned by list_inquiries (g_... or b_...)." } };
const pageProps = { query: str, page: { type: "integer", minimum: 1, default: 1 } };
const definitions: Record<AgentTool, { description: string; inputSchema: unknown; readOnly: boolean }> = {
  list_inquiries: { description: "Search and page through live travel inquiries and contact/follow-up data. No passport or financial credentials.", inputSchema: obj(pageProps), readOnly: true },
  get_inquiry: { description: "Read an inquiry, business notes, booking summary and traveler names/contact details. Passport/visa data, DOB, private links and payment credentials are unavailable.", inputSchema: obj(idProp,["id"]), readOnly: true },
  update_contact: { description: "Update the inquiry contact name and phone. Does not change consent, email identity, bookings or invoices.", inputSchema: obj({...idProp,name:str,phone:str},["id","name","phone"]), readOnly: false },
  set_follow_up: { description: "Set a next action and optional YYYY-MM-DD follow-up date.", inputSchema: obj({...idProp,nextAction:str,dueDate:{type:["string","null"]}},["id","nextAction","dueDate"]), readOnly: false },
  set_inquiry_stage: { description: "Move an inquiry to new, considering, waitlist or closed. Reservation and booking activation remain owner-only.", inputSchema: obj({...idProp,stage:{type:"string",enum:["new","considering","waitlist","closed"]}},["id","stage"]), readOnly: false },
  record_consultation: { description: "Record that a consultation was booked or completed. Does not send emails or create calendar events.", inputSchema: obj({...idProp,status:{type:"string",enum:["booked","completed"]},startsAt:{type:"string",format:"date-time"}},["id","status"]), readOnly: false },
  add_note: { description: "Add a dated business note attributed to Grok. Reuse submissionId when retrying. Never store passport/visa details or secret links here.", inputSchema: obj({...idProp,submissionId:{type:"string",format:"uuid"},body:str},["id","submissionId","body"]), readOnly: false },
  list_prospects: { description: "Search and page through web prospects without search-provider credentials or raw run logs.", inputSchema: obj(pageProps), readOnly: true },
  create_prospect: { description: "Save a prospect from a public source URL. Does not contact anyone.", inputSchema: obj({sourceUrl:str,title:str,excerpt:str,personName:str,targetYear:{type:"integer",minimum:2027,maximum:2100}},["sourceUrl","title","excerpt","personName","targetYear"]), readOnly: false },
  update_prospect: { description: "Update prospect details, notes and follow-up. Pass the current version from list_prospects to prevent overwriting concurrent edits.", inputSchema: obj({id:str,version:{type:"integer",minimum:0},personName:str,travelTiming:str,partySize:str,contactChannel:str,fit:{type:"string",enum:["review","group","fit","either"]},status:{type:"string",enum:["new","reviewed","contacted","replied","not_fit","do_not_contact","archived"]},notes:str,nextAction:str,followUpDate:{type:["string","null"]}},["id","version","personName","travelTiming","partySize","contactChannel","fit","status","notes","nextAction","followUpDate"]), readOnly: false },
  list_departures: { description: "Read published departure dates, prices, meal inclusions and group capacity.", inputSchema: obj({}), readOnly: true },
  list_welcome_credits: { description: "Read welcome credit status. Redeeming credits and changing financial records remain owner-only.", inputSchema: obj({query:str}), readOnly: true },
};
export const agentToolDefinitions = agentToolNames.map(name => ({ name, description: definitions[name].description, inputSchema: definitions[name].inputSchema,
  annotations: { readOnlyHint: definitions[name].readOnly, destructiveHint: !definitions[name].readOnly, openWorldHint: false } }));
const allowsTravelTerms = new Set<AgentTool>(["list_inquiries","list_prospects","list_welcome_credits","create_prospect","update_prospect"]);
export function parseAgentTool(name: string, input: unknown) {
  if (!Object.hasOwn(schemas, name)) throw new Error("Unknown or forbidden tool.");
  const parsed = schemas[name as AgentTool].safeParse(input);
  if (!parsed.success) throw new Error("Invalid tool arguments. Check the tool schema.");
  const payload = JSON.stringify(parsed.data);
  // Searches and public prospect text often mention visas. Still reject credentials and private document links.
  if (privatePayload.test(payload) || (!allowsTravelTerms.has(name as AgentTool) && travelTerms.test(payload))) throw new Error("Do not submit passport/visa information or private links through this connection.");
  return parsed.data;
}
async function saleFor(id: string) {
  const sale = await getSalesProcess(id);
  if (!sale || sale.squareEnvironment !== "production") throw new Error("Inquiry unavailable.");
  return sale;
}
export async function runAgentTool(name: AgentTool, input: unknown, agent: AgentIdentity) {
  // Validate again here so no caller can bypass strict schemas or the allowlist.
  const p = parseAgentTool(name, input) as Record<string, any>;
  if (name === "list_departures") return { departures: vietnamDepartures };
  if (name === "list_welcome_credits") return { credits: (await listCredits(p.query)).map(row => agentProjection(row,["id","email","name","source","created_at","redeemed_at","booking_reference"])) };
  if (name === "list_prospects") {
    const data = await loadProspectDashboard(new URLSearchParams({q:p.query,page:String(p.page),status:"all"}));
    return { prospects:data.prospects.map(row => agentProjection(row,prospectFields)),page:data.page,total:data.total };
  }
  if (name === "create_prospect") return { id:await createProspect(p as z.infer<typeof createProspectSchema>) };
  if (name === "update_prospect") { await updateProspect(p as z.infer<typeof updateProspectSchema>); return {ok:true}; }
  if (name === "list_inquiries") {
    const rows = (await loadSalesProcesses()).filter(row => row.squareEnvironment === "production")
      .filter(row => !p.query || [row.name,row.email,row.phone,row.id].some(value => value.toLowerCase().includes(p.query.toLowerCase())));
    return { inquiries:rows.slice((p.page-1)*50,p.page*50).map(row => agentProjection(row,saleFields)),page:p.page,total:rows.length };
  }
  const sale = await saleFor(p.id);
  if (name === "get_inquiry") {
    const booking = sale.bookingId ? await env.DB!.prepare(`SELECT id,full_name,email,phone,departure,room_preference,party_size,status,referral_code,notes,
      confirmed_booking_total_cents,square_deposit_invoice_status FROM booking_requests WHERE id=?`).bind(sale.bookingId).first() : null;
    const travelers = sale.bookingId ? (await env.DB!.prepare("SELECT id,first_name,last_name,email,traveler_type FROM travelers WHERE booking_request_id=? ORDER BY id").bind(sale.bookingId).all()).results : [];
    return { inquiry:agentProjection(sale,saleFields), booking:booking ? agentProjection(booking,Object.keys(booking)) : null, travelers:travelers.map(row => agentProjection(row,Object.keys(row))),
      notes:(await loadSalesNotes(sale)).map(row => agentProjection(row,["id","body","createdBy","createdAt"])) };
  }
  if (name === "add_note") return {note:await saveSalesNote(sale,{id:p.submissionId,body:p.body},`agent:Grok:${agent.id}`)};
  if (name === "set_follow_up") await saveSalesFollowUp(sale,p.nextAction,p.dueDate);
  if (name === "set_inquiry_stage") {
    // Do not reopen or advance an automated booking: that could release billing/reminder workflows.
    if (["closed","reserved","booking_in_progress"].includes(sale.stage) && p.stage !== sale.stage) throw new Error("The owner must change this booking stage.");
    await setSalesStage(sale,p.stage);
  }
  if (name === "record_consultation") {
    if (p.status === "booked") {
      // Closed and waitlisted inquiries are left unchanged by consultation tracking.
      if (["closed","waitlist"].includes(sale.stage)) throw new Error("Consultation tracking is unavailable for a closed or waitlisted inquiry.");
      await markSalesConsultation(sale,p.startsAt);
    } else await completeSalesConsultation(sale);
  }
  if (name === "update_contact") {
    const statements = [];
    if (sale.bookingId) statements.push(env.DB!.prepare("UPDATE booking_requests SET full_name=?,phone=? WHERE id=?").bind(p.name,p.phone,sale.bookingId));
    if (sale.guideId) {
      statements.push(env.DB!.prepare("UPDATE trip_guide_leads SET first_name=?,phone=? WHERE id=?").bind(p.name,p.phone,sale.guideId));
      // Renewed lead details are read from the latest renewal snapshot.
      statements.push(env.DB!.prepare(`UPDATE inquiry_followup_history SET details_json=json_set(details_json,'$.firstName',?,'$.phone',?)
        WHERE id=(SELECT id FROM inquiry_followup_history WHERE guide_lead_id=? AND event='reopened' ORDER BY julianday(created_at) DESC,rowid DESC LIMIT 1)`).bind(p.name,p.phone,sale.guideId));
    }
    if (statements.length) await env.DB!.batch(statements);
  }
  return {ok:true};
}
