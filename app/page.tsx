/* eslint-disable @next/next/no-img-element -- Photographs are optimized local WebP assets. */
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { QaTripListing } from "./components/qa-session-panel";
import { QaIntakeFlow } from "./components/qa-intake-section";
import { QaIntakeForm } from "./components/qa-intake-form";
import { getSalonPartner, REFERRAL_COOKIE } from "@/lib/salon-referrals";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "./components/brand-logo";
import { photographs } from "./components/journey-photo";
import { TravelMobileHeader } from "./components/travel-mobile-header";
import { LegacyTourLinks } from "./components/legacy-tour-links";
import { ReferralBrand, ReferralProvider } from "./components/referral-brand";
import styles from "./home.module.css";
import { pandawPath } from "./pandaw-river-cruises/cruises";
import { trip as northToSouth } from "./vietnam-north-to-south/itinerary";

export const dynamic = "force-dynamic";
const hero = photographs.fitTerraces;
const north = photographs.fitBay;
const south = photographs.lanterns;
const imageWidths = [640, 1280, 1800];
const imageSet = (file: string) => imageWidths.map(w => `/travel/${file}-${w}.webp ${w}w`).join(", ");

export const metadata = publicPageMetadata({
  title: "Vietnam Small Group Guided Tours | Vietnam Trip Planning | Cookie Paradise Travel Company",
  description: "Explore Vietnam on a hosted small group tour. Explore family kitchens, imperial cities, mountain villages and the stories behind them.",
  path: "/", image: `/travel/${hero.file}-1800.webp`, imageAlt: hero.alt,
});

const journeys = [
  { title: "Discover Southern Vietnam", href: "/southern-vietnam", image: `/travel/${south.file}-1280.webp`,
    srcSet: imageSet(south.file), alt: south.alt,
    route: "Ho Chi Minh City · Mekong Delta · Hue · Hoi An",
    description: "Share lunch in a Mekong Delta home, cruise the Perfume River and make a lantern in Hoi An." },
  { title: "Discover Northern Vietnam", href: "/northern-vietnam", image: `/travel/${north.file}-1280.webp`,
    srcSet: imageSet(north.file), alt: north.alt, route: "Hanoi · Mu Cang Chai · Lan Ha Bay",
    description: "Walk the rice terraces, learn batik in a Hmong home and spend a night among the limestone islands of Lan Ha Bay." },
];

const navigationLinks = <>
  <a href="#journeys">Choose your journey</a>
  <a href="/qa">Free Q&amp;A</a>
  <a href="/private-vietnam-tours">Private trips</a>
  <a href={pandawPath}>Pandaw river cruises</a>
</>;
const contactLink = <a href="/qa" className={styles.call}>Join a free Q&amp;A <ArrowUpRight size={15} aria-hidden="true" /></a>;

export default async function Home({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const linkedPartner = getSalonPartner((await searchParams).ref);
  if (linkedPartner) redirect("/r/" + linkedPartner.code);
  const partner = getSalonPartner((await cookies()).get(REFERRAL_COOKIE)?.value);

  return <ReferralProvider partner={partner}><div className={styles.home}>
    <LegacyTourLinks />
    <a className={styles.skip} href="#main">Skip to content</a>
    <TravelMobileHeader showTagline={false} partnerBrand={partner && <ReferralBrand header />} action={contactLink}>{navigationLinks}</TravelMobileHeader>
    <header className={`${styles.header} travel-desktop-header`}><div className={styles.bar}>
      <div className={styles.brand}><BrandLogo homeHref="/" /><ReferralBrand header /></div>
      <nav className={styles.desktopNav} aria-label="Main navigation">{navigationLinks}{contactLink}</nav>
    </div></header>
    <main id="main">
      <section className={`${styles.hero} travel-bite`} aria-labelledby="welcome">
        <img src={`/travel/${hero.file}-1800.webp`} srcSet={imageSet(hero.file)} sizes="100vw" width={hero.width} height={hero.height} alt={hero.alt} fetchPriority="high" />
        <div className={styles.shade} />
        <div className={styles.heroInner}>
          <h1 id="welcome"><em>Take a bite of</em> <span lang="vi">Việt Nam!</span></h1>
          <a className={styles.explore} href="#journeys">Choose your journey <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
        <span className={styles.location}>Mu Cang Chai, Vietnam</span>
      </section>
      <section className={styles.intro} aria-label="A welcome from Trung">
        <p>It&apos;s a summer day. The hot and humid air is so thick you could slice through it with a knife. Around you, the noises from an endless stream of motorcycles, construction in a nearby building, the honking... muffle your hearing. You smell the exhaust and dust, intermixed with charcoal smoke, fish sauce, and grilled meats from a street food vendor.</p>
        <p>Welcome to Ho Chi Minh City, where boundless energy and a thousand cacophony of sounds, smells, and colors threaten to overwhelm your senses.</p>
        <p>In the midst of chaos, adventure awaits...</p>
        <p>I grew up in Vietnam. My hope is that you’ll come home from our trip with a newfound understanding of my birth country and with treasured moments that will last a lifetime.</p>
        <a href="/why-vietnam" className={styles.signature}>Trung Le <span>Founder, Cookie Paradise Travel Company</span></a>
      </section>
      <section id="journeys" aria-labelledby="journeys-title" className={styles.journeys}>
        <h2 id="journeys-title">Choose your guided Vietnam trip</h2>
        <div className={styles.tiles}>{journeys.map(trip =>
          <a className={styles.tile} key={trip.href} href={trip.href}>
            <div className={`${styles.frame} travel-bite`}><img src={trip.image} srcSet={trip.srcSet} sizes="(min-width: 760px) 45vw, 100vw" loading="lazy" alt={trip.alt} /></div>
            <span className={styles.route}>{trip.route}</span>
            <div className={styles.tileHeading}><h3>{trip.title}</h3><ArrowUpRight aria-hidden="true" /></div>
            <p>{trip.description}</p>
          </a>
        )}
          <article className={styles.featured}>
            <a className={`${styles.tile} ${styles.featuredTile}`} href={northToSouth.path}>
              <div className={`${styles.frame} ${styles.collage} travel-bite`} role="img" aria-label="A woman rowing a sampan in the Mekong Delta, a busy street in Hanoi’s Old Quarter, and the illuminated Ho Chi Minh City skyline">
                <div className={styles.collageLead}>
                  <img src="/travel/mekong-delta-sampan-640.webp" srcSet={imageSet("mekong-delta-sampan")} sizes="(min-width: 760px) 26vw, 46vw" alt="" loading="lazy" />
                </div>
                <div>
                  <img src="/travel/hanoi-old-quarter-640.webp" srcSet="/travel/hanoi-old-quarter-640.webp 640w, /travel/hanoi-old-quarter-1280.webp 1280w" sizes="(min-width: 760px) 24vw, 43vw" alt="" loading="lazy" />
                </div>
                <div>
                  <img src="/travel/ho-chi-minh-city-640.webp" srcSet={imageSet("ho-chi-minh-city")} sizes="(min-width: 760px) 24vw, 43vw" alt="" loading="lazy" />
                </div>
              </div>
              <div>
                <span className={styles.route}>Hanoi to Ho Chi Minh City · 14 days</span>
                <div className={styles.tileHeading}><h3>{northToSouth.title}</h3><ArrowUpRight aria-hidden="true" /></div>
                <p>Cruise Lan Ha Bay, cross the former DMZ, and share lunch in a Mekong Delta home.</p>
              </div>
            </a>
            <p className={styles.featuredCredits}>
              Photos by <a href="https://www.pexels.com/photo/vietnamese-woman-rowing-boat-in-mekong-delta-36714001/">Vitaly Gariev</a>,{" "}
              <a href="https://www.pexels.com/photo/busy-street-scene-in-hanoi-s-old-quarter-vietnam-31833269/">Nguyen Duc Toan</a>, and{" "}
              <a href="https://unsplash.com/photos/ho-chi-minh-city-skyline-at-night-2z35CUCEg-Y">Tat Linh Nguyen</a>.
            </p>
          </article>
          <article className={styles.featured}>
            <a className={`${styles.tile} ${styles.featuredTile}`} href={pandawPath}>
              <div className={`${styles.frame} travel-bite`}>
                <img
                  src="/pandaw/mekong-daylight-960.webp"
                  srcSet="/pandaw/mekong-daylight-640.webp 640w, /pandaw/mekong-daylight-960.webp 960w, /pandaw/mekong-daylight-1440.webp 1440w, /pandaw/mekong-daylight-1920.webp 1920w"
                  sizes="(min-width: 1600px) 880px, (min-width: 760px) 55vw, 100vw"
                  width={960}
                  height={640}
                  alt="The RV Mekong Pandaw and a small boat on the river"
                  loading="lazy"
                />
              </div>
              <div>
                <span className={styles.route}>Vietnam · Cambodia · Laos · Thailand</span>
                <div className={styles.tileHeading}><h3>Pandaw River Cruises</h3><ArrowUpRight aria-hidden="true" /></div>
                <p>Explore floating villages, riverside markets, and temples on a small-ship Mekong cruise operated by Pandaw.</p>
              </div>
            </a>
            <p className={styles.featuredCredits}>Photo courtesy of Pandaw.</p>
          </article>
        </div>
      </section>
      <QaIntakeFlow>
        <QaTripListing nowIso={new Date().toISOString()} formHref="#guide" />
        <QaIntakeForm sectioned />
      </QaIntakeFlow>
    </main>
    <footer className={styles.footer}>
      <div className="flex max-w-full shrink-0 flex-col items-start gap-3 text-sm">
        <BrandLogo footer surface="light" homeHref="/" />
        <FooterPhone />
      </div>
      <nav aria-label="Footer navigation"><a href="/qa">Free Q&amp;A</a><a href="/why-vietnam">Why Vietnam?</a><a href="/vietnam-trip-planning">Travel planning guide</a><a href="/vietnam-tour-faq">Tour FAQ</a><a href="mailto:trung@cookieparadise.co">Email Trung</a><a href="/privacy">Privacy</a></nav>
    </footer>
  </div></ReferralProvider>;
}
