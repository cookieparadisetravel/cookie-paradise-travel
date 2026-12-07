/* eslint-disable @next/next/no-html-link-for-pages -- Use native links for the production vinext router. */
/* eslint-disable @next/next/no-img-element -- Photographs are optimized local WebP assets. */
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { consultationBookingUrl } from "@/lib/consultation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { getSalonPartner, REFERRAL_COOKIE } from "@/lib/salon-referrals";
import { BrandLogo } from "./components/brand-logo";
import { photographs } from "./components/journey-photo";
import { LegacyTourLinks } from "./components/legacy-tour-links";
import { ReferralBrand, ReferralProvider } from "./components/referral-brand";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";
const hero = photographs.fitTerraces;
const north = photographs.fitCafe;
const imageWidths = [640, 1280, 1800];
const imageSet = (file: string) => imageWidths.map(w => `/travel/${file}-${w}.webp ${w}w`).join(", ");

export const metadata = publicPageMetadata({
  title: "Small-Group Journeys in Vietnam | Cookie Paradise Travel Company",
  description: "Discover Southern and Northern Vietnam with Trung Le. Explore family kitchens, imperial cities, mountain villages and the stories behind them.",
  path: "/", image: `/travel/${hero.file}-1800.webp`, imageAlt: hero.alt,
});

const journeys = [
  { title: "Discover Southern Vietnam", href: "/southern-vietnam", image: "/hoi-an-hero.webp",
    srcSet: undefined, alt: "Hội An’s illuminated yellow riverfront reflected in the water at dusk",
    route: "Ho Chi Minh City · Mekong Delta · Huế · Hội An",
    description: "Share lunch in a Mekong Delta home, cruise the Perfume River and make a lantern in Hội An." },
  { title: "Discover Northern Vietnam", href: "/northern-vietnam", image: `/travel/${north.file}-1280.webp`,
    srcSet: imageSet(north.file), alt: north.alt, route: "Hà Nội · Mù Cang Chải · Lan Ha Bay",
    description: "Walk the rice terraces, learn batik in a Hmong home and spend a night among the limestone islands of Lan Ha Bay." },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const linkedPartner = getSalonPartner((await searchParams).ref);
  if (linkedPartner) redirect("/r/" + linkedPartner.code);
  const partner = getSalonPartner((await cookies()).get(REFERRAL_COOKIE)?.value);

  return <ReferralProvider partner={partner}><div className={styles.home}>
    <LegacyTourLinks />
    <a className={styles.skip} href="#main">Skip to content</a>
    <header className={styles.header}><div className={styles.bar}>
      <div className={styles.brand}><BrandLogo homeHref="/" /><ReferralBrand header /></div>
      <nav aria-label="Main navigation"><a href="#journeys">Our journeys</a><a href="/fit">Private trips</a>
        <a href={consultationBookingUrl} className={styles.call}>Talk with Trung <ArrowUpRight size={15} aria-hidden="true" /></a></nav>
    </div></header>
    <main id="main">
      <section className={styles.hero} aria-labelledby="welcome">
        <img src={`/travel/${hero.file}-1800.webp`} srcSet={imageSet(hero.file)} sizes="100vw" width={hero.width} height={hero.height} alt={hero.alt} fetchPriority="high" />
        <div className={styles.shade} />
        <div className={styles.heroInner}>
          <h1 id="welcome">Vietnam,<br /><em>through local eyes.</em></h1>
          <a className={styles.explore} href="#journeys">Explore our journeys <ArrowDown size={17} aria-hidden="true" /></a>
        </div>
        <span className={styles.location}>Mù Cang Chải, Vietnam</span>
      </section>
      <section className={styles.intro} aria-label="A welcome from Trung">
        <p>Pull up a stool for a bowl of phở, fragrant with star anise and fresh herbs. Over a meal, there’s time to hear the family stories behind Vietnam’s wars and the quiet courage it took to rebuild. Out on the Saigon River, container ships pass new glass towers while street vendors on the bank set up for dinner.</p>
        <p>I grew up in Vietnam. My hope is that you’ll come home with a different picture of the country, and a few people you think of whenever you hear its name.</p>
        <a href="/why-vietnam" className={styles.signature}>Trung Le <span>Founder, Cookie Paradise Travel Company</span></a>
      </section>
      <section id="journeys" aria-labelledby="journeys-title" className={styles.journeys}>
        <h2 id="journeys-title">Our journeys</h2>
        <div className={styles.tiles}>{journeys.map(trip =>
          <a className={styles.tile} key={trip.href} href={trip.href}>
            <div className={styles.frame}><img src={trip.image} srcSet={trip.srcSet} sizes="(min-width: 760px) 45vw, 100vw" loading="lazy" alt={trip.alt} /></div>
            <span className={styles.route}>{trip.route}</span>
            <div className={styles.tileHeading}><h3>{trip.title}</h3><ArrowUpRight aria-hidden="true" /></div>
            <p>{trip.description}</p>
          </a>
        )}</div>
      </section>
    </main>
    <footer className={styles.footer}><BrandLogo footer surface="light" homeHref="/" />
      <nav aria-label="Footer navigation"><a href="/why-vietnam">Why Vietnam?</a><a href="/vietnam-trip-planning">Travel planning guide</a><a href="mailto:trung@cookieparadise.co">Email Trung</a><a href="/privacy">Privacy</a></nav>
    </footer>
  </div></ReferralProvider>;
}
