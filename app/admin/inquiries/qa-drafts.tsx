import { qaPartyLabel, qaTripLabel, timingLabel } from "@/lib/qa-intake";
import { listQaDrafts } from "@/lib/qa-drafts";

const updated = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Indianapolis", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

export async function QaDrafts() {
  const rows = await listQaDrafts().catch(() => null);
  if (!rows) return <p className="ws-muted">Unfinished Q&amp;A forms are temporarily unavailable.</p>;
  return (
    <details className="ws-guide-queue" id="unfinished-qa">
      <summary>Unfinished Q&amp;A forms · {rows.length}</summary>
      <p className="ws-muted mt-2">
        Latest draft per email in the past 30 days. Some people may still be filling out the form.
        Drafts don’t register anyone or authorize texts or newsletters.
      </p>
      <div className="max-h-[60vh] overflow-auto">
        {rows.map(row => {
          const details = [
            row.trip && qaTripLabel(row.trip), row.timing && timingLabel(row.trip, row.timing),
            row.party_size === "just_me" ? "Solo traveler" : row.party_size && `Group of ${qaPartyLabel(row.party_size)}`,
            row.interests, row.session_date && `Q&A on ${row.session_date}`,
          ].filter(Boolean);
          return <article key={row.email} className="mt-3 border-t border-[var(--line)] py-3 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>{row.full_name}</strong>
              <time dateTime={row.updated_at}>{updated.format(new Date(row.updated_at))} ET</time>
            </div>
            <p><a className="underline" href={`mailto:${row.email}`}>{row.email}</a>{row.phone && ` · ${row.phone}`}</p>
            {details.length > 0 && <p className="mt-1">{details.join(" · ")}</p>}
            {row.question && <p className="mt-2 whitespace-pre-wrap">{row.question}</p>}
            <p className="ws-muted mt-1">Started on {row.page_path}</p>
          </article>;
        })}
      </div>
    </details>
  );
}
