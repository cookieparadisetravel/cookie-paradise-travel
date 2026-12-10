import { z } from "zod";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { requireOwner } from "@/lib/owner-auth";
import { saveIdeas, saveWorkspaceQuote } from "@/lib/workspace-writing";

const inputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ideas"), body: z.string().trim().max(12000), previous: z.string().max(12000) }),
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
  catch { return json({ error: "Check the fields and make sure the source uses an HTTPS link." }, 400); }

  try {
    if (data.kind === "quote") await saveWorkspaceQuote(data);
    else if (!await saveIdeas(data.body, data.previous)) {
      return json({ error: "Your ideas changed in another tab. Copy your edits before refreshing." }, 409);
    }
    return json({ ok: true });
  } catch {
    return json({ error: "Your changes could not be saved. Please try again." }, 503);
  }
}
