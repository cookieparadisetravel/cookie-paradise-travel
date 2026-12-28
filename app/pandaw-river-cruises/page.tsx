/* The partner images and awards are locally hosted assets. */
/* eslint-disable @next/next/no-img-element */
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { AboutTrung } from "../components/about-trung";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { CruiseCatalog } from "./cruise-catalog";
import { pandawAwardsPath, pandawPath } from "./cruises";
import { PandawHeader } from "./pandaw-brand";
import styles from "./pandaw.module.css";

const heroAlt = "The RV Mekong Pandaw and a small boat on the river in daylight";

export const metadata = publicPageMetadata({
  title: "Pandaw River Cruises in Vietnam & Cambodia | Cookie Paradise Travel",
  description: "Compare five Pandaw Mekong River cruises from Vietnam and Cambodia to Laos and Thailand. Schedule a call with Trung or request a booking.",
  path: pandawPath,
  image: "/pandaw/mekong-daylight-1440.webp",
  imageAlt: heroAlt,
});

const awards = [
  ["usa-today.webp", "USA TODAY 10Best Readers’ Choice 2024, #5 Best River Cruise Line", 160, 160],
  ["world-best.png", "World Cruise Awards 2026, World’s Best River Cruise Line", 128, 153],
  ["conde-nast.webp", "Condé Nast Traveler Readers’ Choice Awards 2023", 160, 160],
  ["tripadvisor.png", "Tripadvisor Travelers’ Choice 2026", 89, 90],
  ["asia-best.png", "World Cruise Awards 2026, Asia’s Best River Cruise Line", 128, 153],
] as const;

export default function PandawCruisesPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#pandaw-main">Skip to content</a>
      <PandawHeader>
        <a href="#about-pandaw">About Pandaw</a>
        <a href="#cruises">Compare cruises</a>
        <a href="#about-trung">About Trung</a>
        <a href="#request-booking">Request booking</a>
      </PandawHeader>
      <main id="pandaw-main">
        <section className={styles.hero} aria-labelledby="pandaw-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Vietnam &amp; Cambodia</p>
            <h1 id="pandaw-title">Mekong river cruises <em>with Pandaw.</em></h1>
            <p className={styles.heroDescription}>Sail past floating villages, explore riverside markets, and spend evenings on the deck of a small ship. Choose a three-night trip or follow the Mekong across four countries.</p>
            <p className={styles.operator}><strong>Pandaw plans and operates these cruises.</strong> Trung Le, your travel agent at Cookie Paradise Travel Company, helps you choose and book your sailing.</p>
            <div className={styles.heroActions}>
              <a href={consultationBookingUrl} className={styles.button} target="_blank" rel="noopener noreferrer">Schedule a call with Trung <ArrowUpRight size={17} aria-hidden="true" /></a>
              <a className={`${styles.button} ${styles.outline}`} href="#request-booking">Request booking</a>
            </div>
            <a href="#cruises" className={styles.textLink}>Compare the five cruises <ArrowDown size={15} aria-hidden="true" /></a>
          </div>
          <figure className={`${styles.heroPhoto} travel-bite`}>
            <img
              src="/pandaw/mekong-daylight-960.webp"
              srcSet="/pandaw/mekong-daylight-640.webp 640w, /pandaw/mekong-daylight-960.webp 960w, /pandaw/mekong-daylight-1440.webp 1440w, /pandaw/mekong-daylight-1920.webp 1920w"
              sizes="(max-width: 900px) 100vw, (max-width: 1600px) calc(52.5vw - 2rem), 808px"
              width={960}
              height={640}
              alt={heroAlt}
              fetchPriority="high"
            />
            <figcaption>Photo courtesy of Pandaw</figcaption>
          </figure>
        </section>

        <section id="about-pandaw" className={styles.about} aria-labelledby="about-pandaw-title">
          <div className={styles.wrap}>
            <h2 id="about-pandaw-title" className={styles.aboutTitle}>THE LEADING RIVER CRUISE COMPANY IN ASIA</h2>
            <p>Pandaw has spent more than 30 years exploring Southeast Asia by river. Its 13 handcrafted ships sail in six countries. With a small number of cabins and shallow drafts, the ships offer attentive service and can reach waterways that larger vessels can’t navigate.</p>
            <ul aria-label="Pandaw awards" className={styles.awards}>
              {awards.map(([file, alt, width, height]) => <li key={file}><img src={`/pandaw/${file}`} alt={alt} width={width} height={height} loading="lazy" /></li>)}
            </ul>
            <a href={pandawAwardsPath} className={styles.textLink}>See Pandaw’s awards <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
        </section>

        <CruiseCatalog>
          <AboutTrung>
            <p>I’m Trung Le, your travel agent for Pandaw cruises at Cookie Paradise Travel Company. I lived in Ho Chi Minh City for seven years, and I can help you decide how a Mekong cruise fits into your time in Vietnam.</p>
            <p>Wondering whether to sail for three nights to Phnom Penh or spend a week traveling between Ho Chi Minh City and Siem Reap? I’ll help you compare routes, check cabin availability and book your sailing. <strong>Pandaw plans and operates each cruise.</strong></p>
          </AboutTrung>
        </CruiseCatalog>
      </main>
      <footer className={`${styles.wrap} ${styles.footer}`}>
        <div><BrandLogo homeHref="/" /><p>Photos and maps courtesy of Pandaw.</p><p><FooterPhone /></p></div>
        <nav aria-label="Company information"><a href="/travel-disclosures">Travel disclosures</a><a href="/privacy">Privacy</a><a href="mailto:trung@cookieparadise.co">Email Trung</a></nav>
      </footer>
    </div>
  );
}
