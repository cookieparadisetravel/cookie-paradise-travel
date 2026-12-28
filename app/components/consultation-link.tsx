import { ArrowRight } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";

export function ConsultationLink({ compact = false, inverse = false, className = "" }: { compact?: boolean; inverse?: boolean; className?: string }) {
  const colors = inverse ? "bg-[var(--navy)] text-white hover:bg-[var(--coffee)]" : "bg-[var(--gold)] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--paper)]";
  return <a href={consultationBookingUrl} target="_blank" rel="noopener noreferrer"
    aria-label="Book a free 30-minute Vietnam trip call with Trung on Google Meet"
    className={"inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[4px] px-6 py-3 text-center text-[17px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)] " + colors + " " + className}>
    {compact ? "Book a free call" : "Book a free Vietnam trip call"}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
  </a>;
}
