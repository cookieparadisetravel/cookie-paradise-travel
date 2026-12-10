"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

function WritingForm({ children, label, getPayload, onSave }: {
  children: ReactNode;
  label: string;
  getPayload: (fields: FormData) => Record<string, unknown>;
  onSave: (payload: Record<string, unknown>, form: HTMLFormElement) => void;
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
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error ?? "Your changes could not be saved.");
      onSave(payload, form);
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

export function IdeasPanel({ initialIdeas }: { initialIdeas: string | null }) {
  const [ideas, setIdeas] = useState(initialIdeas);

  return <section id="ideas" className="ws-agenda ws-writing" aria-labelledby="ws-ideas-title">
    <div className="ws-panel-heading"><h2 id="ws-ideas-title">Idea</h2></div>
    <div className="ws-writing-content">
      {ideas === null ? <p className="ws-muted">Your ideas could not be loaded. Refresh to try again.</p> : <>
        {ideas ? <p className="ws-writing-text">{ideas}</p> : <p className="ws-muted">No ideas saved yet.</p>}
        <details>
          <summary className="ws-text-button">{ideas ? "Edit ideas" : "Add ideas"}</summary>
          <WritingForm label="Save ideas" getPayload={fields => ({
            kind: "ideas", body: fields.get("ideas"), previous: ideas,
          })} onSave={(payload, form) => {
            setIdeas(String(payload.body).trim());
            form.closest("details")?.removeAttribute("open");
          }}>
            <label>Idea notes<textarea name="ideas" defaultValue={ideas} maxLength={12000} rows={8}/></label>
          </WritingForm>
        </details>
      </>}
    </div>
  </section>;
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
