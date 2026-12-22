import { env } from "cloudflare:workers";
import { ensureInquirySalesStorage } from "./inquiry-sales-storage";
import { getSalesProcess, markSalesConsultation } from "./inquiry-sales";
import { findCustomerConsultation } from "./consultation-calendar";

const batchSize = 25;
const hourMs = 60 * 60 * 1000;
const retryWriteHours = 6;

type Candidate = { id: string; recent: number };

function calendarBatch(rows: Candidate[], nowMs: number) {
  if (rows.length <= batchSize) return rows;
  const due = rows.filter(row => !row.recent);
  if (due.length >= batchSize) return due.slice(0, batchSize);

  // A recent failure keeps its timestamp. Rotate the remaining slots by hour
  // so an unreachable calendar cannot keep the same leads at the front.
  const slots = batchSize - due.length;
  const recent = rows.filter(row => row.recent).sort((a, b) => a.id.localeCompare(b.id));
  const start = (Math.floor(nowMs / hourMs) * slots) % recent.length;
  for (let i = 0; i < slots; i++) due.push(recent[(start + i) % recent.length]);
  return due;
}

export async function synchronizeInquiryConsultations(now=new Date()) {
  const result={checked:0,booked:0,failed:0};
  if (env.SQUARE_ENV!=="production" || !env.GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON || !env.CONSULTATION_CALENDAR_ID) return {...result,paused:true};
  await ensureInquirySalesStorage();
  const nowMs = now.getTime();
  const cutoff = new Date(nowMs - retryWriteHours * hourMs).toISOString();
  // Look ahead by at most six hourly batches, but perform at most 25 lookups.
  const {results}=await env.DB!.prepare(`SELECT p.id,
    coalesce(julianday(p.calendar_checked_at) > julianday(?), 0) AS recent
    FROM inquiry_sales p LEFT JOIN booking_requests b ON b.id=p.booking_request_id
    LEFT JOIN trip_guide_leads l ON l.id=p.guide_lead_id WHERE p.archived_at IS NULL AND coalesce(b.square_environment,'production')='production'
    AND coalesce(b.email,l.email,'')!=''
    AND coalesce(b.status,l.status) IN ('new','considering','contacted','consultation_booked') AND p.consultation_starts_at IS NULL
    ORDER BY coalesce(p.calendar_checked_at,'') ASC,p.created_at ASC,p.id ASC LIMIT ?`)
    .bind(cutoff, batchSize * retryWriteHours).all<Candidate>();
  for (const row of calendarBatch(results, nowMs)) {
    const sale=await getSalesProcess(row.id, { seed: false });
    if (!sale) continue;
    let lookupCompleted = false;
    try {
      const since=new Date(sale.createdAt.includes("T") ? sale.createdAt : `${sale.createdAt.replace(" ","T")}Z`).toISOString();
      const appointment=await findCustomerConsultation(sale.email,since);
      lookupCompleted = true;
      if (appointment) {await markSalesConsultation(sale,appointment.startsAt);result.booked++;}
      result.checked++;
    } catch {
      result.failed++;
      if (!lookupCompleted && row.recent) continue;
    }
    await env.DB!.prepare("UPDATE inquiry_sales SET calendar_checked_at=? WHERE id=?").bind(now.toISOString(),row.id).run();
  }
  return result;
}
