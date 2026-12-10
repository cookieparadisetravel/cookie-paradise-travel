import { env } from "cloudflare:workers";

export type WorkspaceQuote = {
  text: string;
  author: string;
  label: string;
  source: string;
  lang: string;
};

let initialized: Promise<unknown> | undefined;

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

export async function loadIdeas() {
  const db = await writingDatabase();
  return (await db.prepare("SELECT body FROM owner_workspace_writing WHERE id = 'ideas'").first<string>("body")) ?? "";
}

export async function saveIdeas(body: string, previous: string) {
  const db = await writingDatabase();
  const result = await db.prepare(`INSERT INTO owner_workspace_writing (id, kind, body) VALUES ('ideas', 'ideas', ?)
    ON CONFLICT(id) DO UPDATE SET body = excluded.body WHERE owner_workspace_writing.body = ?`)
    .bind(body, previous).run();
  return Boolean(result.meta.changes);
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
