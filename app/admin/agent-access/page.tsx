import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/owner-auth";
import { AgentAccessPanel } from "./panel";
export const dynamic = "force-dynamic";
export const metadata = { title:"Agent access | Cookie Paradise Travel",robots:{index:false,follow:false} };
export default async function AgentAccessPage() {
  if (!await requireOwner("/admin/agent-access")) notFound();
  return <main className="ws-page"><div className="ws-heading"><div><p className="ws-eyebrow">TOOLS & INTEGRATIONS</p><h1>Grok agent access.</h1><p className="ws-muted">A separate connection to your travel workspace, with permissions you control.</p></div></div><AgentAccessPanel/></main>;
}
