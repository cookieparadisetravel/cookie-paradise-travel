import { tripInquiry } from "@/lib/trip-calendar";
import { DepartureCalendar } from "../components/departure-calendar";
import { TravelMobileHeader } from "../components/travel-mobile-header";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { QaItineraryCta } from "../components/qa-session-panel";
import { QaIntakeFlow } from "../components/qa-intake-section";
import { QaIntakeForm } from "../components/qa-intake-form";
import { AboutTrung } from "../components/about-trung";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { JourneyPhoto, photographs } from "../components/journey-photo";
import { days, trip } from "./itinerary";
import styles from "./journey.module.css";

export const dynamic = "force-dynamic";

const tripDescription = "Travel from Hanoi to Ho Chi Minh City on a 14-day small-group journey through Vietnam’s wartime history, with the former DMZ, Vinh Moc, Ky Anh, Cu Chi, and a night on Lan Ha Bay.";
const routeMap = "/travel/vietnam-north-to-south-route.svg";

export const metadata = publicPageMetadata({
  title: `${trip.title} | 2027 & 2028 Departures`,
  description: tripDescription,
  path: trip.path,
  image: "/travel/hue-citadel-1800.webp",
  imageAlt: photographs.hue.alt,
});

const historyStops = [
  {
    region: "Northern Vietnam",
    title: "Hanoi’s wartime landmarks",
    description: "See Long Bien Bridge, the John McCain memorial, and a B-52 wreck site. At Hoa Lo Prison Museum, learn how the site was used during French colonial rule and the Vietnam War.",
  },
  {
    region: "Central Vietnam",
    title: "The Ho Chi Minh Trail and the DMZ",
    description: "Visit Commander Cave, a wartime logistics site, then explore Vinh Moc, Hien Luong Bridge, and Quang Tri Citadel. Meet a villager near the Ky Anh tunnels and hear how the war affected local families.",
  },
  {
    region: "Southern Vietnam",
    title: "The Cu Chi tunnels and Reunification Palace",
    description: "Follow the story south to Cu Chi and the former war rooms at Reunification Palace in Ho Chi Minh City. Hear how people used the underground network and what the war meant for the community.",
  },
];

const included = [
  "Twelve nights on land, including two in a Ground Lodge at Auko Phong Nha Resort, plus one night aboard a shared cruise on Lan Ha Bay.",
  "Two domestic flights, Hanoi to Dong Hoi and Da Nang to Ho Chi Minh City.",
  "Vietnam e-visa fee and application assistance.",
  "Private ground transportation, scheduled airport transfers, and English-speaking local guides.",
  "Scheduled activities, admissions, boat trips, and the meals listed day by day.",
];

const separate = [
  "International flights into Hanoi and out of Ho Chi Minh City.",
  "Travel insurance, gratuities, and personal expenses.",
  "Meals and drinks outside the itinerary and optional experiences.",
];

const emailHref = tripInquiry("inDepth");
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", trailingZeroDisplay: "stripIfInteger",
});

const navigationLinks = <>
  <a href="#history">Wartime history</a>
  <a href="#itinerary">Itinerary</a>
  <a href="#inclusions">Price &amp; inclusions</a>
  <a href="#about-trung">About Trung</a>
</>;

export default function VietnamNorthToSouthPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#trip-main">Skip to content</a>
      <TravelMobileHeader action={<a href="#qa-session">Join a free Q&amp;A <ArrowUpRight aria-hidden="true" size={16} /></a>}>
        {navigationLinks}
      </TravelMobileHeader>
      <header className={`${styles.header} travel-desktop-header`}>
        <div className={styles.headerInner}>
          <BrandLogo tagline homeHref="/" />
          <nav aria-label="Trip navigation">{navigationLinks}</nav>
          <a className={styles.headerContact} href="#qa-session">Join a free Q&amp;A <ArrowUpRight aria-hidden="true" size={16} /></a>
        </div>
      </header>

      <main id="trip-main">
        <section className={styles.hero} aria-labelledby="trip-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Hanoi to Ho Chi Minh City · 2027 &amp; 2028</p>
            <h1 id="trip-title">{trip.titleLead}: <em>{trip.titleRoute}</em></h1>
            <p className={styles.heroSummary}>Cross the former DMZ, step into wartime tunnels, and hear how local families lived through the years that shaped modern Vietnam. Along the way, cruise Lan Ha Bay and share lunch in a Mekong Delta home.</p>
            <div className={styles.actions}>
              <a className={styles.button} href="#itinerary">Explore the 14 days <ArrowDown aria-hidden="true" size={17} /></a>
            </div>
          </div>
          <JourneyPhoto photo="hue" className={styles.heroPhoto} sizes="(min-width: 950px) 52vw, 100vw" priority />
        </section>

        <dl className={styles.facts} aria-label="Trip at a glance">
          <div><dt>Duration</dt><dd>14 days / 13 nights</dd></div>
          <div><dt>Group size</dt><dd>Up to {trip.maxGuests} guests</dd></div>
          <div><dt>Route</dt><dd>Hanoi → Ho Chi Minh City</dd></div>
          <div><dt>Departures</dt><dd>2027 &amp; 2028</dd></div>
        </dl>

        <QaIntakeFlow>
        <QaItineraryCta trip="inDepth" nowIso={new Date().toISOString()} formHref="#guide" />

        <DepartureCalendar trip="inDepth" />

        <section id="history" className={styles.section} aria-labelledby="history-title">
          <div className={styles.sectionIntro}>
            <div>
              <h2 id="history-title">Hear the history where it happened.</h2>
              <p>Local guides take you from colonial-era Hanoi through the former dividing line between North and South Vietnam to the sites that tell the story of the war and reunification.</p>
            </div>
            <JourneyPhoto photo="longBienDay" className={styles.routePhoto} sizes="(max-width: 740px) 88vw, (max-width: 1600px) 40vw, 640px" />
          </div>
          <div className={styles.historyGrid}>
            {historyStops.map(stop => (
              <article key={stop.region}>
                <p className={styles.eyebrow}>{stop.region}</p>
                <h3>{stop.title}</h3>
                <p>{stop.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.culture} aria-labelledby="culture-title">
          <JourneyPhoto photo="fitBay" className={styles.culturePhoto} sizes="(min-width: 950px) 50vw, 100vw" />
          <div>
            <h2 id="culture-title">From a night on the bay to lunch in the delta.</h2>
            <p>Wake up on Lan Ha Bay. Choose how to spend your afternoon at Auko Phong Nha Resort, then explore the limestone chambers of Paradise Cave the next morning. Farther south, meet mat weavers near Hoi An and spend a day on the Mekong Delta’s waterways.</p>
            <p>There’s a full free day in Hoi An, with time for a slow morning, a walk through the old town, or an afternoon at the beach.</p>
          </div>
        </section>

        <section id="itinerary" className={styles.section} aria-labelledby="itinerary-title">
          <div className={styles.routeOverview}>
            <div className={styles.routeIntro}>
              <h2 id="itinerary-title">Your day-by-day itinerary</h2>
              <p>Open each day for the planned activities, included meals, and overnight stop.</p>
              <JourneyPhoto photo="phongNhaValley" className={styles.routePhoto} sizes="(max-width: 740px) 88vw, (max-width: 1600px) 45vw, 700px" />
            </div>
            <figure className={styles.routeMap}>
              <a href={routeMap} target="_blank" rel="noopener noreferrer" aria-label="Open the North to South Vietnam route map at full size">
                {/* eslint-disable-next-line @next/next/no-img-element -- Locally hosted SVG works at any resolution. */}
                <img
                  src={routeMap}
                  width={1000}
                  height={1450}
                  loading="lazy"
                  decoding="async"
                  alt="Start in Hanoi and cruise Lan Ha Bay and Cat Ba Island via Tuan Chau Port. Return to Hanoi and fly to Dong Hoi. Drive via Phong Nha, the former DMZ, Hue and Hoi An. Fly from Da Nang to Ho Chi Minh City for day trips to the Mekong Delta and Cu Chi tunnels."
                />
              </a>
              <figcaption>
                <span>Hanoi → Lan Ha Bay → Phong Nha → Hue → Hoi An → Ho Chi Minh City</span>
                <a href={routeMap} download>Download the route map</a>
              </figcaption>
            </figure>
          </div>
          <div className={styles.itinerary}>
            {days.map((day, index) => (
              <Fragment key={day.title}>
                {"featurePhoto" in day && (
                  <JourneyPhoto photo={day.featurePhoto} className={`${styles.routePhoto} ${styles.dayPanorama}`} sizes="(max-width: 1200px) 88vw, 1056px" />
                )}
                <details className={styles.day} open={index === 0}>
                  <summary>
                    <span className={styles.dayNumber}>Day {index + 1}</span>
                    <span className={styles.dayHeading}><strong>{day.title}</strong><span>{day.place}</span></span>
                    <Plus aria-hidden="true" size={21} />
                  </summary>
                  <div className={styles.dayDetails}>
                    <p>{day.description}</p>
                    <dl>
                      <div><dt>Included meals</dt><dd>{day.meals}</dd></div>
                      {"overnight" in day && <div><dt>Overnight</dt><dd>{day.overnight}</dd></div>}
                    </dl>
                    {"photo" in day && <JourneyPhoto photo={day.photo} className={styles.dayPhoto} sizes="(min-width: 760px) 34rem, 80vw" />}
                  </div>
                </details>
              </Fragment>
            ))}
          </div>
        </section>

        <section id="inclusions" className={styles.practical} aria-labelledby="inclusions-title">
          <div className={styles.section}>
            <div className={styles.priceGrid}>
              <div>
                <h2 id="inclusions-title">{trip.year} price &amp; inclusions</h2>
                <p>Two domestic flights and your Vietnam e-visa are included. Ask about availability for your preferred departure and room.</p>
              </div>
              <div className={styles.priceCard}>
                <p className={styles.price}>{dollars.format(trip.sharedRoomPrice)}</p>
                <p>Per person in USD, based on two people sharing a room.</p>
                <dl>
                  <div><dt>Single supplement</dt><dd>+{dollars.format(trip.singleSupplement)}</dd></div>
                  <div><dt>Total with a private room</dt><dd>{dollars.format(trip.sharedRoomPrice + trip.singleSupplement)}</dd></div>
                </dl>
                <a className={styles.textLink} href="#contact">Ask about departures <ArrowUpRight aria-hidden="true" size={16} /></a>
              </div>
            </div>
            <div className={styles.inclusionGrid}>
              <div><h3>Included in your trip</h3><ul>{included.map(item => <li key={item}>{item}</li>)}</ul></div>
              <div><h3>Budget separately for</h3><ul>{separate.map(item => <li key={item}>{item}</li>)}</ul></div>
            </div>
            <div className={styles.pace}>
              <h3>Walking, caves, and tunnels</h3>
              <p>Expect city walking, uneven paths, and stairs at some sites. Paradise Cave has a stepped uphill approach. Underground passages can be narrow and low, and you can stay above ground at Cu Chi. Ask Trung about alternatives if you prefer to avoid enclosed spaces. Cruise and cave activities depend on local conditions.</p>
            </div>
          </div>
        </section>

        <AboutTrung>
          <p>I’m Trung Le. I grew up in Yên Bái in northern Vietnam and Bình Dương in the south. Later, I lived in Ho Chi Minh City for seven years.</p>
          <p>As you travel south from Hanoi, listen for the way the accents change. I hope you’ll take the time to ask questions, too. At the Ky Anh tunnels, you’ll meet a local resident who can tell you how the war affected families here. In the Mekong Delta, you’ll sit down to lunch with a family in their home.</p>
        </AboutTrung>

        <section id="contact" className={styles.contact} aria-labelledby="contact-title">
          <div className={styles.section}>
            <div>
              <h2 id="contact-title">Talk with Trung about this trip.</h2>
              <p>Tell me when you’d like to travel, who’s coming, and which parts of Vietnam’s history you’re most curious about.</p>
              <div className={styles.actions}>
                <a className={styles.button} href="#qa-session">Join a free online Q&amp;A <ArrowUpRight aria-hidden="true" size={17} /></a>
                <a className={styles.textLink} href={emailHref}>Email Trung about this trip</a>
              </div>
              <p>Prefer a private conversation? <a className={styles.textLink} href={consultationBookingUrl}>Book a 30-minute call</a>.</p>
            </div>
            <JourneyPhoto photo="longBienDusk" className={styles.contactPhoto} sizes="(max-width: 740px) 88vw, (max-width: 1200px) 34vw, 400px" />
          </div>
        </section>
        <QaIntakeForm sectioned defaultTrip="inDepth" />
        </QaIntakeFlow>
      </main>

      <footer className={styles.footer}>
        <div className="flex max-w-full shrink-0 flex-col items-start gap-3 text-sm">
          <BrandLogo homeHref="/" />
          <FooterPhone />
        </div>
        <nav aria-label="More from Cookie Paradise Travel">
          <Link href="/northern-vietnam">Discover Northern Vietnam</Link>
          <Link href="/southern-vietnam">Discover Southern Vietnam</Link>
          <Link href="/travel-disclosures">Travel disclosures</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </footer>
    </div>
  );
}
