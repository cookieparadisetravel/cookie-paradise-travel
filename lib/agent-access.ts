import { env } from "cloudflare:workers";

export const agentSchema = [
  `CREATE TABLE IF NOT EXISTS agent_credentials (id TEXT PRIMARY KEY, name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, revoked_at TEXT, last_used_at TEXT, created_by TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS agent_activity (id TEXT PRIMARY KEY, credential_id TEXT NOT NULL, tool TEXT NOT NULL, target TEXT NOT NULL, outcome TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS agent_activity_date ON agent_activity(created_at)`,
  `CREATE TABLE IF NOT EXISTS agent_rate_limits (credential_id TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL)`,
];
let ready: Promise<unknown> | undefined;
export async function agentDb() {
  if (!env.DB) throw new Error("Agent storage unavailable");
  if (!ready) ready = env.DB.batch(agentSchema.map(sql => env.DB!.prepare(sql)));
  try { await ready; } catch (e) { ready = undefined; throw e; }
  return env.DB;
}
export async function hashAgentToken(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}
export type AgentIdentity = { id: string; name: string; expires_at: string };
export async function createAgentCredential(owner: string) {
  const db = await agentDb();
  const token = "cpt_agent_" + Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
  const id = crypto.randomUUID(), now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 90 * 86400000).toISOString();
  // Rotation and initial creation are atomic. Revoked keys are retained for audit.
  await db.batch([
    db.prepare("UPDATE agent_credentials SET revoked_at=? WHERE revoked_at IS NULL").bind(now),
    db.prepare("INSERT INTO agent_credentials(id,name,token_hash,created_at,expires_at,created_by) VALUES (?,'Grok',?,?,?,?)")
      .bind(id, await hashAgentToken(token), now, expiresAt, owner),
  ]);
  return { id, token, expiresAt };
}
export async function revokeAgentCredential(id: string) {
  const db = await agentDb();
  await db.prepare("UPDATE agent_credentials SET revoked_at=coalesce(revoked_at,?) WHERE id=?").bind(new Date().toISOString(), id).run();
}
export async function agentAccessOverview() {
  const db = await agentDb();
  const credentials = await db.prepare("SELECT id,name,created_at,expires_at,revoked_at,last_used_at FROM agent_credentials ORDER BY created_at DESC LIMIT 25").all();
  const activity = await db.prepare("SELECT credential_id,tool,target,outcome,created_at FROM agent_activity ORDER BY created_at DESC,rowid DESC LIMIT 50").all();
  return { credentials: credentials.results, activity: activity.results };
}
export async function authenticateAgent(request: Request): Promise<AgentIdentity | null> {
  // Only this dedicated endpoint accepts agent credentials. No cookies, query tokens or owner impersonation.
  const match = /^Bearer (cpt_agent_[0-9a-f]{64})$/.exec(request.headers.get("authorization") ?? "");
  if (!match) return null;
  const db = await agentDb(), now = new Date().toISOString();
  return db.prepare("SELECT id,name,expires_at FROM agent_credentials WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?")
    .bind(await hashAgentToken(match[1]), now).first<AgentIdentity>();
}
export async function allowAgentRequest(agent: AgentIdentity) {
  const db = await agentDb(), window = Math.floor(Date.now() / 60000);
  const row = await db.prepare(`INSERT INTO agent_rate_limits VALUES (?,?,1) ON CONFLICT(credential_id) DO UPDATE SET
    attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END,window=excluded.window RETURNING attempts`)
    .bind(agent.id, window).first<{ attempts: number }>();
  return !!row && row.attempts <= 60;
}
export async function agentAudit(agent: AgentIdentity, tool: string, target: string, outcome: string) {
  const db = await agentDb(), now = new Date().toISOString();
  // Store metadata only: never credentials, request bodies, customer notes or documents.
  await db.batch([
    db.prepare("INSERT INTO agent_activity VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(), agent.id, tool, target.slice(0, 100), outcome, now),
    db.prepare("UPDATE agent_credentials SET last_used_at=? WHERE id=?").bind(now, agent.id),
  ]);
}
