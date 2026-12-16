import { travelDisclosures } from "@/lib/travel-disclosures";

const phone = travelDisclosures.phone;
const callLink = `tel:${phone.replace(/[^+0-9]/g, "")}`;

export function FooterPhone() {
  return (
    <a className="inline-block max-w-full py-1 font-semibold underline underline-offset-4" href={callLink}>
      Trung - US <span className="whitespace-nowrap">{phone}</span>
    </a>
  );
}

export function ContactFooter() {
  return (
    <footer className="border-t border-black/15 bg-[#faf8f3] px-5 py-5 text-center text-base text-[var(--ink)]">
      <FooterPhone />
    </footer>
  );
}
