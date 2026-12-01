import { visaDb } from "./visa-information-storage";
import type { PreparationStatusRow } from "./booking-preparation";

export const preparationSchema = [
  `CREATE TABLE IF NOT EXISTS traveler_flights (traveler_id INTEGER PRIMARY KEY REFERENCES travelers(id), booking_id INTEGER NOT NULL REFERENCES booking_requests(id), status TEXT NOT NULL DEFAULT 'not_started', arrival_details TEXT NOT NULL DEFAULT '', departure_details TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS preparation_emails (id TEXT PRIMARY KEY, booking_id INTEGER NOT NULL, traveler_id INTEGER NOT NULL, recipient_email TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, sent_at TEXT, message_id TEXT, created_by TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS preparation_emails_traveler ON preparation_emails(traveler_id,created_at)`,
];
let ready: Promise<unknown> | undefined;
export async function preparationDb() {
  const db = await visaDb();
  if (!ready) ready = db.batch(preparationSchema.map(sql => db.prepare(sql)));
  try { await ready; } catch (error) { ready = undefined; throw error; }
  return db;
}
// Select only workflow status. Passport answers, photos and private links never enter the dashboard feed.
export async function loadPreparationStatuses(inquiryId?: number): Promise<PreparationStatusRow[]> {
  const db = await preparationDb();
  const query = db.prepare(`SELECT t.booking_request_id AS booking_id,t.id AS traveler_id,v.status AS visa_status,f.status AS flight_status FROM travelers t
    LEFT JOIN visa_information_submissions v ON v.traveler_id=t.id AND v.booking_id=t.booking_request_id
    LEFT JOIN traveler_flights f ON f.traveler_id=t.id AND f.booking_id=t.booking_request_id
    ${inquiryId === undefined ? "" : "WHERE t.booking_request_id=?"}`);
  return (await (inquiryId === undefined ? query : query.bind(inquiryId)).all<PreparationStatusRow>()).results;
}
