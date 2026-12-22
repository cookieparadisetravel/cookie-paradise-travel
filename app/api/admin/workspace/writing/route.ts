import { z } from "zod";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { requireOwner } from "@/lib/owner-auth";
import { addIdea, deleteIdea, editIdea, saveWorkspaceQuote } from "@/lib/workspace-writing";

const ideaId = z.union([z.string().uuid(), z.literal("ideas")]);
const ideaBody = z.string().trim().min(1).max(12000);
const revision = z.number().int().nonnegative();
const inputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("idea-create"), id: z.string().uuid(), body: ideaBody }),
  z.object({ kind: z.literal("idea-edit"), id: ideaId, body: ideaBody, revision }),
  z.object({ kind: z.literal("idea-delete"), id: ideaId, revision }),
  z.object({
    kind: z.literal("quote"),
    text: z.string().trim().min(1).max(2000),
    author: z.string().trim().min(1).max(200),
    label: z.string().trim().min(1).max(200),
    source: z.string().trim().url().max(1000).refine(url => /^https:\/\//i.test(url)),
    lang: z.enum(["en", "vi"]),
  }),
]);

const json = (data: unknown, status = 200) => Response.json(data, {
  status,
  headers: { "Cache-Control": "private, no-store" },
});

export async function POST(request: Request) {
  if (!sameOrigin(request) || !await requireOwner("/admin")) return json({ error: "Not authorized." }, 403);

  let data: z.infer<typeof inputSchema>;
  try { data = inputSchema.parse(JSON.parse(await boundedBody(request, 150000))); }
  catch { return json({ error: "Check the fields and try again." }, 400); }

  try {
    if (data.kind === "quote") {
      await saveWorkspaceQuote(data);
      return json({ ok: true });
    }
    const result = data.kind === "idea-delete"
      ? await deleteIdea(data.id, data.revision)
      : data.kind === "idea-edit"
        ? await editIdea(data.id, data.body, data.revision)
        : await addIdea(data.id, data.body);
    if (!result) return json({ error: "This idea changed in another tab. Copy any edits before refreshing." }, 409);
    return json(data.kind === "idea-delete" ? { ok: true } : { ok: true, idea: result });
  } catch {
    return json({ error: "Your changes could not be saved. Please try again." }, 503);
  }
}
