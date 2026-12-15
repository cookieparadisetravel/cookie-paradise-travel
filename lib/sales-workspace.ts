// Server-only storage for human agents. Owner and automation credentials are never used here.
export const schema = [
  `CREATE TABLE IF NOT EXISTS sales_agents (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL, created_by TEXT NOT NULL, last_login INTEGER,
    horizon INTEGER NOT NULL DEFAULT 0, last_request INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sales_agent_assignments (
    sales_id TEXT PRIMARY KEY REFERENCES inquiry_sales(id) ON DELETE CASCADE,
    agent TEXT NOT NULL REFERENCES sales_agents(id), assigned_at TEXT NOT NULL, assigned_by TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sales_agent_cases ON sales_agent_assignments(agent)`,
  `CREATE TABLE IF NOT EXISTS sales_agent_codes (
    agent TEXT PRIMARY KEY REFERENCES sales_agents(id), challenge TEXT UNIQUE NOT NULL,
    digest TEXT NOT NULL, attempts INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sales_agent_sessions (
    digest TEXT PRIMARY KEY, agent TEXT NOT NULL REFERENCES sales_agents(id), expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sales_agent_limits (key TEXT PRIMARY KEY, expires INTEGER NOT NULL, hits INTEGER NOT NULL)`
];

export type Agent = {id:string; name:string; email:string; phone:string; enabled:number; horizon:number};
export type Case = {
  id:string; name:string; email:string; phone:string; stage:string; updated:string;
  guideId:string|null; booking:number|null; departure:string|null; accepted:string|null; due:string|null;
  action:string; agent:string|null; interest:string; signed:number; travelers:number;
  submitted:number; locked:number;
};
export type Changes = {name:string; phone:string; stage:string; note:string; due:string; action:string; interest:string};
export const stages = ["new","considering","booking_in_progress","waitlist"];
export const levels = ["High","Ambivalent","Unknown"];
export async function digest(s:string) {
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
const random = () => crypto.randomUUID()+crypto.randomUUID();
export async function prepareWorkspace(db:D1Database) {
  await db.batch(schema.map(sql=>db.prepare(sql)));
}
export async function addAgent(db:D1Database,name:string,email:string,phone:string,owner:string) {
  const result=await db.prepare(`INSERT INTO sales_agents (id,name,email,phone,created_at,created_by)
    VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING`)
    .bind(crypto.randomUUID(),name,email.trim().toLowerCase(),phone,new Date().toISOString(),owner).run();
  return result.meta.changes===1;
}
export async function disable(db:D1Database,id:string) {
  await db.batch([
    db.prepare("UPDATE sales_agents SET enabled=0 WHERE id=?").bind(id),
    db.prepare("DELETE FROM sales_agent_sessions WHERE agent=?").bind(id),
    db.prepare("DELETE FROM sales_agent_codes WHERE agent=?").bind(id),
    db.prepare("DELETE FROM sales_agent_assignments WHERE agent=?").bind(id)
  ]);
}
export async function assign(db:D1Database,id:string,agent:string,owner:string) {
  if(!agent) return db.prepare("DELETE FROM sales_agent_assignments WHERE sales_id=?").bind(id).run();
  return db.prepare(`INSERT INTO sales_agent_assignments (sales_id,agent,assigned_at,assigned_by)
    SELECT p.id,a.id,?,? FROM inquiry_sales p JOIN sales_agents a ON a.id=? AND a.enabled=1
    LEFT JOIN booking_requests b ON b.id=p.booking_request_id
    WHERE p.id=? AND p.archived_at IS NULL AND coalesce(b.square_environment,'production')='production'
    ON CONFLICT(sales_id) DO UPDATE SET agent=excluded.agent,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at`)
    .bind(new Date().toISOString(),owner,agent,id).run();
}
export async function issue(db:D1Database,email:string,ip:string,send:(to:Agent,code:string)=>Promise<unknown>,now=Date.now()) {
  const nonce=random();
  const limited=await db.batch([
    db.prepare("DELETE FROM sales_agent_limits WHERE expires<=?").bind(now),
    db.prepare("DELETE FROM sales_agent_codes WHERE expires<=?").bind(now),
    db.prepare("DELETE FROM sales_agent_sessions WHERE expires<=?").bind(now),
    db.prepare(`INSERT INTO sales_agent_limits VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits`)
      .bind(await digest(ip),now+900000)
  ]);
  if(Number((limited[3].results[0] as {hits:number}).hits)>12) return nonce;
  const agent=await db.prepare(`UPDATE sales_agents SET last_request=? WHERE enabled=1 AND email=? AND last_request<=?
     RETURNING id,name,email`).bind(now,email.trim().toLowerCase(),now-60000).first<Agent>();
  if(!agent) return nonce;
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,"0");
  const challenge=await digest(nonce);
  await db.prepare(`INSERT OR REPLACE INTO sales_agent_codes (agent,challenge,digest,attempts,expires)
    SELECT id,?,?,0,? FROM sales_agents WHERE id=? AND enabled=1 AND last_request=?`)
    .bind(challenge,await digest(nonce+":"+code),now+600000,agent.id,now).run();
  try { await send(agent,code); }
  catch { await db.prepare("DELETE FROM sales_agent_codes WHERE challenge=?").bind(challenge).run(); }
  return nonce;
}
export async function verify(db:D1Database,nonce:string,code:string,now=Date.now()) {
  if(nonce.length!==72 || !/^\d{8}$/.test(code)) return null;
  const challenge=await digest(nonce), proof=await digest(nonce+":"+code), token=random(), key=await digest(token);
  const result=await db.batch([
    db.prepare(`INSERT INTO sales_agent_sessions (digest,agent,expires)
      SELECT ?,c.agent,? FROM sales_agent_codes c JOIN sales_agents a ON a.id=c.agent AND a.enabled=1
      WHERE c.challenge=? AND c.digest=? AND c.attempts<5 AND c.expires>?`)
      .bind(key,now+8*3600000,challenge,proof,now),
    db.prepare("UPDATE sales_agent_codes SET attempts=attempts+1 WHERE challenge=?").bind(challenge),
    db.prepare("DELETE FROM sales_agent_codes WHERE challenge=? AND (digest=? OR attempts>=5)").bind(challenge,proof),
    db.prepare("UPDATE sales_agents SET last_login=? WHERE id=(SELECT agent FROM sales_agent_sessions WHERE digest=?)").bind(now,key)
  ]);
  return result[0].meta.changes===1?token:null;
}
export async function session(db:D1Database,token:string,now=Date.now()) {
  if(token.length!==72) return null;
  return db.prepare(`SELECT a.id,a.name,a.horizon FROM sales_agents a JOIN sales_agent_sessions s ON s.agent=a.id
    WHERE s.digest=? AND s.expires>? AND a.enabled=1`).bind(await digest(token),now).first<Agent>();
}
// Do not select owner notes, marketing permissions, payment details or traveler documents.
const projection=`SELECT p.id,p.guide_lead_id AS guideId,p.booking_request_id AS booking,p.updated_at AS updated,
  coalesce(b.full_name,l.first_name) AS name,coalesce(b.email,l.email) AS email,coalesce(b.phone,l.phone,'') AS phone,
  coalesce(b.status,l.status) AS stage,p.follow_up_date AS due,p.next_action AS action,
  a.agent,b.departure,b.company_accepted_at AS accepted,coalesce(i.level,'Unknown') AS interest,
  EXISTS(SELECT 1 FROM inquiry_followup_history h WHERE h.guide_lead_id=l.id AND h.event='reopened') AS locked,
  (SELECT count(*) FROM travelers t WHERE t.booking_request_id=b.id) AS travelers,
  (SELECT count(*) FROM travelers t WHERE t.booking_request_id=b.id AND EXISTS
    (SELECT 1 FROM agreement_acceptances ac WHERE ac.traveler_id=t.id)) AS signed,
  (SELECT count(*) FROM travelers t WHERE t.booking_request_id=b.id AND EXISTS
    (SELECT 1 FROM agreement_invitations ai WHERE ai.traveler_id=t.id AND ai.invitation_email_sent_at IS NOT NULL)) AS submitted
  FROM inquiry_sales p LEFT JOIN sales_agent_assignments a ON a.sales_id=p.id
  LEFT JOIN booking_requests b ON b.id=p.booking_request_id
  LEFT JOIN trip_guide_leads l ON l.id=p.guide_lead_id
  LEFT JOIN inquiry_interest_levels i ON i.sales_id=p.id
  WHERE p.archived_at IS NULL AND coalesce(b.square_environment,'production')='production'
    AND coalesce(b.status,l.status)!='closed'`;
const sort=" ORDER BY p.follow_up_date IS NULL,p.follow_up_date,p.updated_at DESC";
export async function ownerRows(db:D1Database) {
  return (await db.prepare(projection+sort).all<Case>()).results;
}
export async function assignedRows(db:D1Database,id:string) {
  return (await db.prepare(projection+" AND a.agent=? AND EXISTS(SELECT 1 FROM sales_agents WHERE id=a.agent AND enabled=1)"+sort)
    .bind(id).all<Case>()).results;
}
export async function notes(db:D1Database,agent:string) {
  return (await db.prepare(`SELECT n.sales_id,n.body,n.created_at FROM inquiry_sales_notes n
    JOIN sales_agent_assignments a ON a.sales_id=n.sales_id JOIN sales_agents u ON u.id=a.agent
    WHERE a.agent=? AND u.enabled=1 AND n.created_by='sales-agent:'||u.id ORDER BY n.created_at DESC`)
    .bind(agent).all<{sales_id:string;body:string;created_at:string}>()).results;
}
export function validEdit(x:Changes) {
  return x.name.length>0 && x.name.length<=120 && x.phone.length<=40 && /^[+0-9() .x-]*$/.test(x.phone)
    && stages.includes(x.stage) && levels.includes(x.interest) && x.note.length<=5000 && x.action.length<=400
    && (!x.due || (!!x.action && /^\d{4}-\d\d-\d\d$/.test(x.due) && Number.isFinite(Date.parse(x.due))
       && new Date(x.due).toISOString().slice(0,10)===x.due));
}
export async function edit(db:D1Database,agent:string,id:string,updated:string,x:Changes) {
  if(!validEdit(x)) return false;
  // Repeat the authorization and version test within the same atomic D1 batch as every write.
  const check=` FROM inquiry_sales p JOIN sales_agent_assignments a ON a.sales_id=p.id
    JOIN sales_agents u ON u.id=a.agent AND u.enabled=1 JOIN trip_guide_leads l ON l.id=p.guide_lead_id
    WHERE p.id=? AND a.agent=? AND p.updated_at=? AND p.archived_at IS NULL AND p.booking_request_id IS NULL
    AND l.status IN ('new','considering','booking_in_progress','waitlist','consultation_booked','contacted','qualified')
    AND NOT EXISTS (SELECT 1 FROM inquiry_sales other WHERE other.guide_lead_id=l.id AND other.id<>p.id AND other.archived_at IS NULL)`;
  const scope=[id,agent,updated],at=new Date().toISOString();
  const items=[
    db.prepare(`INSERT INTO inquiry_followup_history (id,guide_lead_id,cycle_id,event,status,created_at,details_json)
      SELECT ?,p.guide_lead_id,'sales','agent_updated','recorded',?,json_object('agent',u.name,'from',l.status,'to',?)`+check)
      .bind(crypto.randomUUID(),at,x.stage,...scope),
    db.prepare(`INSERT INTO inquiry_interest_levels(sales_id,level) SELECT p.id,?`+check+
      " ON CONFLICT(sales_id) DO UPDATE SET level=excluded.level").bind(x.interest,...scope),
    ...(x.note?[db.prepare(`INSERT INTO inquiry_sales_notes(id,sales_id,body,created_by,created_at)
      SELECT ?,p.id,?,'sales-agent:'||u.id,?`+check).bind(crypto.randomUUID(),x.note,at,...scope)]:[]),
    db.prepare(`UPDATE trip_guide_leads SET
      first_name=CASE WHEN EXISTS(SELECT 1 FROM inquiry_followup_history h WHERE h.guide_lead_id=trip_guide_leads.id AND h.event='reopened') THEN first_name ELSE ? END,
      phone=CASE WHEN EXISTS(SELECT 1 FROM inquiry_followup_history h WHERE h.guide_lead_id=trip_guide_leads.id AND h.event='reopened') THEN phone ELSE ? END,
      status=?,contacted_at=CASE WHEN ?='considering' THEN coalesce(contacted_at,?) ELSE contacted_at END
      WHERE id IN (SELECT p.guide_lead_id`+check+")").bind(x.name,x.phone,x.stage,x.stage,at,...scope),
    db.prepare(`UPDATE inquiry_sales SET next_action=?,follow_up_date=?,updated_at=? WHERE id IN (SELECT p.id`+check+")")
       .bind(x.action,x.due||null,at,...scope)
  ];
  const result=await db.batch(items);
  return result[0].meta.changes===1;
}
