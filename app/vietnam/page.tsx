import { TravelMobileHeader } from "../components/travel-mobile-header";
import { SouthernHeroPhoto } from "../components/southern-hero-photo";
import { photographs } from "../components/journey-photo";
import { SouthernRouteMap } from "../components/southern-route-map";
/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation avoids the vinext client-router failure observed in production. */
/* eslint-disable @next/next/no-img-element -- Responsive photographs are served as pre-sized local WebP files. */
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { cookies } from "next/headers";
import { ArrowRight, ChevronDown, Plane, Users, Utensils } from "lucide-react";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { TripGuideForm } from "../components/trip-guide-form";
import { TripBudget } from "../components/trip-budget";
import { ReferralBrand, ReferralProvider } from "../components/referral-brand";
import { getSalonPartner, REFERRAL_COOKIE } from "@/lib/salon-referrals";
import { consultationBookingUrl } from "@/lib/consultation";
import { getPublicTripAvailability } from "@/lib/public-trip-availability";
import { vietnamDepartures, formatUsd, summerMealSummary } from "@/lib/trip-availability";
import { sharedRoom2028, southernMealUpgradeUsd, southernSharedRoomPrices } from "@/lib/trip-calendar";
import { DepartureOptions } from "../components/departure-options";

export const dynamic = "force-dynamic";
export const metadata = publicPageMetadata({
  title: "Vietnam Small-Group Tours, 2027 & 2028 Departures",
  description: "Discover Southern Vietnam with 2027 and 2028 departures on an 8-day tour for 4–8 guests through Ho Chi Minh City, the Mekong Delta, Hue and Hoi An. See pricing, a full trip budget and the free itinerary.",
  path: "/vietnam",
  image: "/travel/hoi-an-lanterns-1280.webp",
  imageAlt: photographs.lanterns.alt,
});

const summerDeparture = vietnamDepartures.find(item => !item.allMealsIncluded)!;
const decemberDeparture = vietnamDepartures.find(item => item.allMealsIncluded)!;
const inclusions = [
  { icon: Utensils, title: "Hotels & meals", description: "Seven hotel nights. Summer 2027 departures include seven breakfasts, five lunches, and three dinners, including a home-hosted Mekong lunch and Hue royal dinner. The December 27, 2027 departure includes every meal." },
  { icon: Plane, title: "Flights, transfers & Vietnam visa", description: "The Ho Chi Minh City–Hue flight, private ground transportation, scheduled airport transfers, private boats and your Vietnam visa." },
  { icon: Users, title: "Guides & experiences", description: "English-speaking local guides, admission fees and scheduled activities, from a vintage-Jeep food tour to Hoi An’s culinary challenge." },
];
const questions = [
  ["Which flights should I book?", "Plan to arrive in Ho Chi Minh City at Tan Son Nhat International Airport (SGN) on day one of your selected departure, and depart from Da Nang International Airport (DAD), near Hoi An, on day eight. See the departure options for exact start and end dates. Your U.S. departure and arrival dates depend on the flight schedule. Confirm flight plans with Trung before purchasing."],
  ["Can couples share a room?", "Yes. Couples can request a queen bed or separate beds, subject to availability. The private-room supplement is for a traveler who wants a room to themselves."],
  ["Who hosts the trip?", "Summer 2027 departures are hosted by Trung or another carefully selected Cookie Paradise Travel Company host, with English-speaking local guides. On December 27, 2027, a Cookie Paradise Travel Company host and English-speaking local guides accompany the group. Trung plans the December trip and is your contact before you go. He is not on that departure."],
  ["Which departure dates can I choose?", "Open 2027 or 2028 under Departure dates to see each trip’s start and end dates. You can request a seat for 2027 or email Trung about availability for 2028."],
];

export default async function VietnamTrip() {
  const partner = getSalonPartner((await cookies()).get(REFERRAL_COOKIE)?.value);
  const availabilities = await Promise.all(vietnamDepartures.map(item => getPublicTripAvailability(item.tripSlug, item.departure, item.capacity)));

  return <ReferralProvider partner={partner}>
    <main className="bright-home min-h-screen bg-[var(--sand)] text-[var(--ink)]">
      <TravelMobileHeader partnerBrand={partner && <ReferralBrand header />} action={<a href={consultationBookingUrl} target="_blank" rel="noopener noreferrer">Talk with Trung</a>}>
        <a href="#departures">Departure dates</a>
        <a href="#pricing">Pricing and payments</a>
        <a href="#get-guide">Get the itinerary &amp; pricing</a>
        <a href="/southern-vietnam">Discover Southern Vietnam</a>
        <a href="/northern-vietnam">Discover Northern Vietnam</a>
        <a href="/private-vietnam-tours">Private trips</a>
      </TravelMobileHeader>
      <header className="travel-desktop-header border-b border-black/10 bg-[var(--sand)]">
        <div className="site-header-bar mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div className="site-header-brand flex min-w-0 items-center gap-4">
            <span className="site-header-home flex min-w-0 flex-col items-start gap-2"><BrandLogo surface="light" tagline homeHref="/" /></span>
            <ReferralBrand header />
          </div>
          <a className="site-header-call rounded-full border border-black/25 px-4 py-2 text-sm font-semibold hover:bg-black/5" href={consultationBookingUrl} target="_blank" rel="noopener noreferrer">Talk with Trung <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <section aria-labelledby="vietnam-title">
        <div className="destination-hero relative isolate flex min-h-[480px] items-center justify-center overflow-hidden px-5 py-20 text-center text-white sm:min-h-[560px]">
          <SouthernHeroPhoto />
          <div aria-hidden="true" className="absolute inset-0 -z-10" />
          <div className="hero-essential-copy">
            <p className="mb-5 text-sm font-semibold uppercase tracking-[.14em]">Small-group Vietnam tour</p>
            <h1 id="vietnam-title" className="max-w-4xl font-serif text-[clamp(2.8rem,7vw,6rem)] font-normal leading-[1.08] tracking-[-.025em]">Discover<br />Southern Vietnam</h1>
            <p className="mt-6 text-base font-semibold leading-7 sm:text-xl">8 days · 4–8 guests · 2027 &amp; 2028</p>
            <a href="#get-guide" className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-7 py-3 text-base font-bold text-[var(--ink)] shadow-lg hover:bg-[var(--ink)] hover:text-[var(--paper)]">Get the 2027 itinerary & pricing <ArrowRight aria-hidden="true" size={18} /></a>
          </div>
          <a href={photographs.lanterns.source} target="_blank" rel="noopener noreferrer" className="absolute bottom-4 right-5 rounded bg-black/60 px-2 py-1 text-xs text-white underline underline-offset-2">Hoi An · Photo by Kyle Thacker</a>
        </div>
        <DepartureOptions availabilities={availabilities} referral={partner ? `${partner.name} (${partner.code})` : undefined} />
        <div className="mx-auto max-w-3xl px-5 pb-10 text-center sm:px-8 sm:pb-12">
          <p className="text-lg leading-8">Taste Ho Chi Minh City (Saigon), drift through the Mekong Delta, explore imperial Hue and wander lantern-lit Hoi An—with your hotels, local guides and daily experiences arranged.</p>
          <p className="mt-5 text-base leading-7"><strong className="text-2xl">{formatUsd(summerDeparture.sharedRoomUsd)} per traveler</strong> · summer 2027<br /><strong className="text-2xl">{formatUsd(decemberDeparture.sharedRoomUsd)} per traveler</strong> · December 27, 2027, every meal included<br />2028 trips start at <strong>{formatUsd(sharedRoom2028.southern)}</strong> per traveler.<br /><span className="text-sm">Shared room · International airfare extra</span></p>
        </div>
      </section>

      <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-6 bg-[var(--cream)] py-12 sm:py-16">
        <div className="mx-auto grid max-w-7xl items-start gap-8 px-5 sm:px-8 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[.12em] text-[var(--orange)]">2027 and 2028 prices</p>
            <h2 id="pricing-title" className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">Plan your trip with the full picture.</h2>
            <p className="mt-5 max-w-xl text-lg leading-8"><strong>For 2027, a $500 nonrefundable deposit is required per traveler.</strong> Pay the balance in monthly installments, with the final payment due two months before your selected departure. See the <a className="underline underline-offset-4" href="#departures">2027 departure dates</a> for final payment deadlines.</p>
            <p className="mt-4 max-w-xl text-lg leading-8">For 2028, email Trung about your preferred departure. We’re taking inquiries only.</p>
            <div className="mt-6 flex flex-wrap items-center gap-5"><a href="/southern-vietnam#faq" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Cancellation & booking terms</a></div>
          </div>
          <div className="rounded-[4px] border border-black/15 bg-white p-6 sm:p-8">
            <h3 className="font-serif text-2xl">Tour price per person</h3>
            <p className="mt-2 text-base leading-7">Shared room · 4–8 travelers. Both December trips include all meals. Other departures include {summerMealSummary}. Add all meals on those trips for {formatUsd(southernMealUpgradeUsd)} per person.</p>
            <dl className="mt-5 divide-y divide-black/10">{southernSharedRoomPrices.map(([group, price]) => <div key={group} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4"><dt className="font-semibold">{group}</dt><dd className="font-serif text-3xl text-[var(--orange)]">{price}</dd></div>)}</dl>
            <p className="mt-3 border-t border-black/15 pt-5 text-base leading-7">Private room in 2027: <strong>+$399</strong>, subject to availability. Ask Trung about private rooms for 2028.</p>
          </div>
        </div>
        <TripBudget />
      </section>

      <section aria-label="Your Southern Vietnam route" className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16"><SouthernRouteMap /></section>

      <section aria-labelledby="included-title" className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-14">
          <figure className="homepage-life-photo inclusions-life-photo">
            <img src="/travel/vietnam-market-duy-1280.webp" srcSet="/travel/vietnam-market-duy-640.webp 640w, /travel/vietnam-market-duy-1280.webp 1280w, /travel/vietnam-market-duy-1800.webp 1800w" sizes="(min-width: 1024px) 48vw, 100vw" width={1800} height={1013} alt="Vendors seated among baskets of fresh herbs and vegetables outside a neighborhood shop in Vietnam, with scooters lining the street" loading="lazy" decoding="async" />
            <figcaption><a href="https://www.pexels.com/photo/vibrant-vietnamese-street-market-scene-30372197/" target="_blank" rel="noopener noreferrer" aria-label="Photo by Duy Nguyen on Pexels (opens in a new tab)">Photo: Duy Nguyen</a></figcaption>
          </figure>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[.12em] text-[var(--orange)]">Included in your tour</p>
            <h2 id="included-title" className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">Get closer to everyday Vietnam.</h2>
            <div className="mt-7 divide-y divide-black/15">{inclusions.map(({ icon: Icon, title, description }) => <div key={title} className="flex gap-4 py-5 first:pt-0"><Icon aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-[var(--orange)]" /><div><h3 className="font-serif text-2xl">{title}</h3><p className="mt-2 text-base leading-7">{description}</p></div></div>)}</div>
            <a className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--orange)] underline underline-offset-4" href="/southern-vietnam#daily-schedule">Explore the day-by-day itinerary <ArrowRight aria-hidden="true" size={17} /></a>
          </div>
        </div>
      </section>

      <section aria-label="Get the itinerary and meet your trip planner" className="border-y border-black/10 bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[.9fr_1.1fr] lg:gap-16">
          <div>
            <img src="/trung-le-avatar.webp" alt="Trung Le, founder of Cookie Paradise Travel Company" width={480} height={480} loading="lazy" className="travel-bite mb-6 aspect-square w-40 object-cover object-center sm:w-48" />
            <p className="text-sm font-semibold uppercase tracking-[.12em] text-[var(--orange)]">A local connection to Vietnam</p>
            <h2 className="mt-3 font-serif text-4xl leading-tight">Meet Trung, your trip planner.</h2>
            <p className="mt-5 max-w-lg text-lg leading-8">Born in Vietnam and based in Columbus, Indiana, Trung Le spent seven years living in Ho Chi Minh City. He created this trip to share its food, everyday life and places he knows.</p>
            <p className="mt-4 max-w-lg text-base leading-7">Start with the free itinerary, or talk through your questions in a 30-minute Google Meet. No obligation to book.</p>
            <a href={consultationBookingUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-black/30 px-6 py-3 text-center font-semibold hover:bg-black/5">Book a free call with Trung <ArrowRight aria-hidden="true" size={18} /></a>
          </div>
          <TripGuideForm showCity />
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="mx-auto max-w-4xl scroll-mt-6 px-5 py-12 sm:px-8 sm:py-16">
        <h2 id="faq-title" className="font-serif text-4xl">A few practical questions</h2>
        <div className="mt-7 divide-y divide-black/15 border-y border-black/15">{questions.map(([question, answer]) => <details key={question} className="group py-5"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{question}<ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" /></summary><p className="mt-3 pr-4 text-base leading-8">{answer}</p></details>)}</div>
        <p className="mt-6 text-base leading-7">Prefer mountain walks and an overnight bay cruise? <a href="/northern-vietnam" className="font-semibold underline underline-offset-4">Discover Northern Vietnam · 2027 and 2028 dates.</a></p>
        <p className="mt-4 text-base leading-7">Looking for different dates or your own itinerary? <a href="/private-vietnam-tours" className="font-semibold underline underline-offset-4">Explore private Vietnam trips.</a></p>
      </section>

      <footer className="border-t border-black/15 px-5 py-8 text-center text-sm leading-7">Cookie Paradise Travel Company LLC · Columbus, Indiana<br /><FooterPhone /><br /><a className="underline" href="/southern-vietnam">Full Vietnam tour itinerary</a><span className="mx-3">·</span><a className="underline" href="/vietnam-trip-planning">Vietnam planning guide</a><span className="mx-3">·</span><a className="underline" href="/privacy">Privacy</a><span className="mx-3">·</span><a className="underline" href="mailto:trung@cookieparadise.co">Email Trung</a></footer>
    </main>
  </ReferralProvider>;
}
