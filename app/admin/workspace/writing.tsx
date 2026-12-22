"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { WorkspaceIdea } from "@/lib/workspace-writing";

type WritingResult = { ok?: boolean; error?: string; idea?: WorkspaceIdea };
function WritingForm({ children, label, getPayload, onSave }: {
  children: ReactNode;
  label: string;
  getPayload: (fields: FormData) => Record<string, unknown>;
  onSave: (result: WritingResult, form: HTMLFormElement) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = getPayload(new FormData(form));
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/workspace/writing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as WritingResult;
      if (!response.ok || !result.ok) throw new Error(result.error ?? "Your changes could not be saved.");
      onSave(result, form);
      setMessage("Saved.");
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof SyntaxError) ? error.message : "Your changes could not be saved. Check that you’re signed in.");
    } finally {
      setSaving(false);
    }
  }

  return <form className="ws-writing-form" onSubmit={submit}>
    {children}
    <button type="submit" className="ws-button" disabled={saving}>{saving ? "Saving…" : label}</button>
    <p role="status" className="ws-muted">{message}</p>
  </form>;
}

const ideaDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Indiana/Indianapolis",
});

function IdeaEntry({ idea, onEdit, onDelete }: {
  idea: WorkspaceIdea;
  onEdit: (idea: WorkspaceIdea) => void;
  onDelete: () => void;
}) {
  return <article className="ws-idea-entry">
    <header className="ws-idea-dates ws-muted">
      {idea.id === "ideas" ? "Imported " : "Saved "}
      <time dateTime={idea.createdAt}>{ideaDate.format(new Date(idea.createdAt))}</time>
      {idea.updatedAt !== idea.createdAt && <> · Edited <time dateTime={idea.updatedAt}>{ideaDate.format(new Date(idea.updatedAt))}</time></>}
    </header>
    <p className="ws-writing-text">{idea.body}</p>
    <details>
      <summary className="ws-text-button">Edit idea</summary>
      <WritingForm label="Save changes" getPayload={fields => ({
        kind: "idea-edit", id: idea.id, revision: idea.revision, body: fields.get("ideas"),
      })} onSave={(result, form) => {
        if (result.idea) onEdit(result.idea);
        form.closest("details")?.removeAttribute("open");
      }}>
        <label>Idea notes<textarea name="ideas" defaultValue={idea.body} maxLength={12000} rows={6} required/></label>
      </WritingForm>
    </details>
    <details>
      <summary className="ws-text-button">Delete idea</summary>
      <WritingForm label="Confirm deletion" getPayload={() => ({
        kind: "idea-delete", id: idea.id, revision: idea.revision,
      })} onSave={onDelete}>
        <p>Delete this idea?</p>
      </WritingForm>
    </details>
  </article>;
}

export function IdeasPanel({ initialIdeas }: { initialIdeas: WorkspaceIdea[] | null }) {
  const [ideas, setIdeas] = useState(initialIdeas);
  const submission = useRef<{ id: string; body: string } | null>(null);

  return <details id="ideas" className="ws-agenda ws-writing" aria-labelledby="ws-ideas-title">
    <summary className="ws-panel-heading ws-ideas-toggle"><h2 id="ws-ideas-title">Idea</h2></summary>
    <div className="ws-writing-content">
      {ideas === null ? <p className="ws-muted">Your ideas could not be loaded. Refresh to try again.</p> : <>
        {ideas.length === 0 && <p className="ws-muted">No ideas saved yet.</p>}
        <details className="ws-idea-add">
          <summary className="ws-text-button">Add an idea</summary>
          <WritingForm label="Save idea" getPayload={fields => {
            const body = String(fields.get("ideas")).trim();
            if (submission.current?.body !== body) submission.current = { id: crypto.randomUUID(), body };
            return { kind: "idea-create", ...submission.current };
          }} onSave={(result, form) => {
            const saved = result.idea;
            if (saved) setIdeas(current => [saved, ...(current ?? []).filter(item => item.id !== saved.id)]);
            submission.current = null;
            form.reset();
            form.closest("details")?.removeAttribute("open");
          }}>
            <label>Idea notes<textarea name="ideas" maxLength={12000} rows={6} required/></label>
          </WritingForm>
        </details>
        {ideas.map(idea => <IdeaEntry key={idea.id} idea={idea}
          onEdit={saved => setIdeas(current => current?.map(item => item.id === saved.id ? saved : item) ?? null)}
          onDelete={() => setIdeas(current => current?.filter(item => item.id !== idea.id) ?? null)}
        />)}
      </>}
    </div>
  </details>;
}

export function QuoteEditor() {
  const router = useRouter();
  return <section id="add-quote" className="ws-agenda ws-writing" aria-label="Add to the quote list">
    <details className="ws-writing-content">
      <summary className="ws-text-button">Add a quote</summary>
      <WritingForm label="Save quote" getPayload={fields => ({
        kind: "quote", ...Object.fromEntries(fields),
      })} onSave={(_, form) => { form.reset(); router.refresh(); }}>
        <label>Quote<textarea name="text" required maxLength={2000} rows={6}/></label>
        <label>Author<input name="author" required maxLength={200}/></label>
        <label>Source title<input name="label" required maxLength={200}/></label>
        <label>Source link<input name="source" type="url" required maxLength={1000}/></label>
        <label>Language<select name="lang"><option value="en">English</option><option value="vi">Vietnamese</option></select></label>
      </WritingForm>
    </details>
  </section>;
}
