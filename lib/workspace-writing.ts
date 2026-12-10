import { env } from "cloudflare:workers";

export type WorkspaceQuote = {
  text: string;
  author: string;
  label: string;
  source: string;
  lang: string;
};

export type WorkspaceIdea = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  revision: number;
};

let initialized: Promise<unknown> | undefined;
let ideasInitialized: Promise<unknown> | undefined;

async function writingDatabase() {
  if (!env.DB) throw new Error("Workspace storage unavailable");
  const db = env.DB;
  initialized ??= db.prepare(`CREATE TABLE IF NOT EXISTS owner_workspace_writing (
    id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '', label TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '',
    UNIQUE(kind, body, author, label, source, lang)
  )`).run();
  try { await initialized; }
  catch (error) { initialized = undefined; throw error; }
  return db;
}

async function ideasDatabase() {
  const db = await writingDatabase();
  if (!ideasInitialized) {
    const now = new Date().toISOString();
    ideasInitialized = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS owner_workspace_ideas (
        id TEXT PRIMARY KEY NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, deleted_at TEXT
      )`),
      db.prepare(`INSERT INTO owner_workspace_ideas (id, body, created_at, updated_at)
        SELECT id, body, ?, ? FROM owner_workspace_writing WHERE id = 'ideas' AND trim(body) <> ''
        ON CONFLICT(id) DO NOTHING`).bind(now, now),
    ]);
  }
  try { await ideasInitialized; }
  catch (error) { ideasInitialized = undefined; throw error; }
  return db;
}

const ideaColumns = "id, body, created_at AS createdAt, updated_at AS updatedAt, revision";

export async function loadIdeas() {
  const db = await ideasDatabase();
  const { results } = await db.prepare(`SELECT ${ideaColumns} FROM owner_workspace_ideas
    WHERE deleted_at IS NULL ORDER BY created_at DESC, rowid DESC`).all<WorkspaceIdea>();
  return results;
}

export async function addIdea(id: string, body: string) {
  const db = await ideasDatabase();
  const now = new Date().toISOString();
  const added = await db.prepare(`INSERT INTO owner_workspace_ideas (id, body, created_at, updated_at)
    VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING ${ideaColumns}`)
    .bind(id, body, now, now).first<WorkspaceIdea>();
  return added ?? db.prepare(`SELECT ${ideaColumns} FROM owner_workspace_ideas
    WHERE id = ? AND body = ? AND deleted_at IS NULL`).bind(id, body).first<WorkspaceIdea>();
}

export async function editIdea(id: string, body: string, revision: number) {
  const db = await ideasDatabase();
  const edited = await db.prepare(`UPDATE owner_workspace_ideas
    SET body = ?, updated_at = ?, revision = revision + 1
    WHERE id = ? AND revision = ? AND deleted_at IS NULL RETURNING ${ideaColumns}`)
    .bind(body, new Date().toISOString(), id, revision).first<WorkspaceIdea>();
  return edited ?? db.prepare(`SELECT ${ideaColumns} FROM owner_workspace_ideas
    WHERE id = ? AND revision = ? AND body = ? AND deleted_at IS NULL`)
    .bind(id, revision + 1, body).first<WorkspaceIdea>();
}

export async function deleteIdea(id: string, revision: number) {
  const db = await ideasDatabase();
  const result = await db.prepare(`UPDATE owner_workspace_ideas
    SET deleted_at = ?, revision = revision + 1
    WHERE id = ? AND revision = ? AND deleted_at IS NULL`)
    .bind(new Date().toISOString(), id, revision).run();
  return Boolean(result.meta.changes || await db.prepare(
    "SELECT id FROM owner_workspace_ideas WHERE id = ? AND deleted_at IS NOT NULL",
  ).bind(id).first());
}

export async function loadWorkspaceQuotes() {
  const db = await writingDatabase();
  const { results } = await db.prepare(`SELECT body AS text, author, label, source, lang
    FROM owner_workspace_writing WHERE kind = 'quote' ORDER BY rowid`).all<WorkspaceQuote>();
  return results;
}

export async function saveWorkspaceQuote(quote: WorkspaceQuote) {
  const db = await writingDatabase();
  await db.prepare(`INSERT INTO owner_workspace_writing (id, kind, body, author, label, source, lang)
    VALUES (?, 'quote', ?, ?, ?, ?, ?) ON CONFLICT(kind, body, author, label, source, lang) DO NOTHING`)
    .bind(crypto.randomUUID(), quote.text, quote.author, quote.label, quote.source, quote.lang).run();
}
