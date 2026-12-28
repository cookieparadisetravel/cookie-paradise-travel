import { ContactFooter } from "@/app/components/footer-phone";
import { TravelMobileHeader } from "../components/travel-mobile-header";
import { BrandLogo } from "@/app/components/brand-logo";
import { consultationBookingUrl } from "@/lib/consultation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { vietnamTourFaqJsonPath, vietnamTourFaqPath, vietnamTourFaqSchema, vietnamTourFaqs } from "@/lib/vietnam-tour-faq";

export const metadata = publicPageMetadata({
  title: "Vietnam Tour FAQ | Cookie Paradise Travel",
  description: "Answers about Cookie Paradise’s guided Vietnam tours, including group size, itineraries, walking, flights, meals, e-visas and private trips.",
  path: vietnamTourFaqPath,
});

const tourLinks = [
  { href: "/southern-vietnam", label: "Discover Southern Vietnam" },
  { href: "/northern-vietnam", label: "Discover Northern Vietnam" },
  { href: "/private-vietnam-tours", label: "Private Vietnam tours" },
];

export default function VietnamTourFaqPage() {
  const itineraryLinks = tourLinks.map(({ href, label }) => <a key={href} href={href} className="underline underline-offset-4">{label}</a>);
  return <>
    <TravelMobileHeader action={<a href={consultationBookingUrl}>Talk with Trung</a>}>{itineraryLinks}</TravelMobileHeader>
    <main className="travel-faq bg-[var(--sand)] px-5 py-10 text-[var(--ink)] sm:px-8 sm:py-16">
    <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(vietnamTourFaqSchema).replace(/</g, "\\u003c"),
    }} />
    <link rel="alternate" type="application/ld+json" href={vietnamTourFaqJsonPath} title="Vietnam tour FAQ in JSON-LD" />
    <div className="mx-auto max-w-3xl">
      <div className="travel-desktop-header"><BrandLogo tagline homeHref="/" /></div>
      <h1 className="section-title mt-10">Vietnam tour questions</h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-[var(--muted-ink)]">
        Compare the trips and get a feel for the pace, what’s included and how to plan your flights.
      </p>
      <nav aria-label="Vietnam itineraries" className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
        {itineraryLinks}
      </nav>
      <div className="mt-10 divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {vietnamTourFaqs.map(({ question, answer }) => <section key={question} className="py-6">
          <h2 className="font-serif text-2xl leading-snug">{question}</h2>
          <p className="mt-3 text-base leading-7 text-[var(--muted-ink)]">{answer}</p>
        </section>)}
      </div>
      <a href={consultationBookingUrl} className="mt-8 inline-flex min-h-12 items-center rounded-full bg-[var(--gold)] px-6 py-3 text-sm font-bold">
        Book a free call with Trung
      </a>
    </div>
    </main>
    <ContactFooter />
  </>;
}
