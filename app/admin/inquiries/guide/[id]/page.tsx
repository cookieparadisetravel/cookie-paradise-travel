import { guideEmailState } from "@/lib/guide-email-state";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireOwner } from "@/lib/owner-auth";
import { loadLeadInbox } from "@/lib/lead-inbox";
import { getSalesForGuide } from "@/lib/inquiry-sales";
import { InquirySalesPanel } from "../../inquiry-sales-panel";
import { InquiryNotes } from "../../inquiry-notes";
import { CoupleEditor } from "../../couple-editor";
import { GuideRequestSummary } from "../../guide-request-summary";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inquiry details | Cookie Paradise Travel", robots: { index: false, follow: false } };

export default async function GuideInquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  if (!await requireOwner(`/admin/inquiries/guide/${id}`)) notFound();
  const { leads } = await loadLeadInbox(null, { id });
  const lead = leads[0];
  if (!lead) notFound();
  if (lead.couple_primary_id && lead.couple_primary_id!==id) redirect(`/admin/inquiries/guide/${lead.couple_primary_id}`);
  const sale=await getSalesForGuide(id);
  if (sale?.bookingId && !lead.partner_id) redirect(`/admin/inquiries/${sale.bookingId}?section=overview`);
  const {leads:allLeads}=await loadLeadInbox(null);
  const partner=lead.partner_id ? allLeads.find(item=>item.id===lead.partner_id) : undefined;
  const contacts=await Promise.all([lead,...(partner?[partner]:[])].map(async contact=>({lead:contact,sale:contact.id===id?sale:await getSalesForGuide(contact.id)})));
  const candidates=allLeads.filter(item=>item.id!==id && !item.couple_primary_id).map(item=>({id:item.id,name:item.first_name,contact:item.email||item.phone}));
  return <main className="ws-legacy-page"><div className="mx-auto max-w-[1500px]">
    {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Native navigation avoids the deployed vinext Link failure. */}
    <a className="inline-flex min-h-11 items-center rounded-full border border-[var(--line)] bg-white px-4 text-sm font-bold" href="/admin/inquiries">← Back to inquiries</a>
    <p className="mt-7 text-xs font-extrabold uppercase tracking-widest text-[var(--orange)]">Owner dashboard</p><h1 className="mt-2 mb-6 font-serif text-3xl font-bold">{lead.first_name}{partner && ` & ${partner.first_name}`}</h1>

    {contacts.map(({lead:contact,sale:contactSale})=><section key={contact.id} className="mb-8" aria-label={contact.first_name}>
    {partner && <h2 className="mb-3 text-2xl font-bold">{contact.first_name}</h2> }
    {contactSale && <div className="mb-5 grid gap-5 lg:grid-cols-3"><div className="min-w-0 lg:col-span-2"><InquirySalesPanel key={`${contactSale.id}-${contactSale.updatedAt}`} sale={contactSale} suggestedAction={["needs_guide","guide_review"].includes(guideEmailState(contact).bucket) ? guideEmailState(contact).action : undefined} /></div><div className="rounded-2xl border border-[var(--line)] bg-white p-5"><InquiryNotes salesId={contactSale.id} /></div></div>}
    <GuideRequestSummary key={`${contact.id}-${contact.status}`} lead={contact} manageStage={false} />
    </section>)}
    {sale && <details className="lead-disclosure rounded-2xl border border-[var(--line)] bg-white p-5"><summary>Partner settings</summary><CoupleEditor salesId={sale.id} partnerName={partner?.first_name} candidates={candidates} /></details>}
  </div></main>;
}
