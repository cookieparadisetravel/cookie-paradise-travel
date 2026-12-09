/* The partner images and awards are locally hosted assets. */
/* eslint-disable @next/next/no-img-element */
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { consultationBookingUrl } from "@/lib/consultation";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { BrandLogo } from "../components/brand-logo";
import { CruiseCatalog } from "./cruise-catalog";
import { pandawPath } from "./cruises";
import styles from "./pandaw.module.css";

export const metadata = publicPageMetadata({
  title: "Pandaw River Cruises in Vietnam & Cambodia | Cookie Paradise Travel",
  description: "Compare five Pandaw Mekong River cruises from Vietnam and Cambodia to Laos and Thailand. Schedule a call with Trung or request a booking.",
  path: pandawPath,
  image: "/pandaw/mekong-hero.webp",
  imageAlt: "Pandaw small ship on the Mekong River",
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
      <header className={styles.header}>
        <div className={`${styles.wrap} ${styles.headerInner}`}>
          <div className={styles.brands} aria-label="Cookie Paradise Travel Company and Pandaw">
            <BrandLogo homeHref="/" />
            <img className={styles.pandawLogo} src="/pandaw/logo.png" alt="Pandaw River Expeditions" width={1170} height={420} />
          </div>
          <nav aria-label="Pandaw cruise navigation">
            <a href="#about-pandaw">About Pandaw</a>
            <a href="#cruises">Compare cruises</a>
            <a href="#request-booking">Request booking</a>
          </nav>
        </div>
      </header>
      <main id="pandaw-main">
        <section className={styles.hero} aria-labelledby="pandaw-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Vietnam &amp; Cambodia</p>
            <h1 id="pandaw-title">Mekong river cruises <em>with Pandaw.</em></h1>
            <p className={styles.heroDescription}>Sail past floating villages, explore riverside markets, and spend evenings on the deck of a small ship. Choose a three-night trip or follow the Mekong across four countries.</p>
            <p className={styles.operator}><strong>Cruises are operated by Pandaw.</strong> Trung at Cookie Paradise Travel Company helps you choose and book your sailing.</p>
            <div className={styles.heroActions}>
              <a href={consultationBookingUrl} className={styles.button} target="_blank" rel="noopener noreferrer">Schedule a call with Trung <ArrowUpRight size={17} aria-hidden="true" /></a>
              <a className={`${styles.button} ${styles.outline}`} href="#request-booking">Request booking</a>
            </div>
            <a href="#cruises" className={styles.textLink}>Compare the five cruises <ArrowDown size={15} aria-hidden="true" /></a>
          </div>
          <figure className={styles.heroPhoto}>
            <img src="/pandaw/mekong-hero.webp" width={768} height={510} alt="The RV Bassac Pandaw on the river" fetchPriority="high" />
            <figcaption>Photo courtesy of Pandaw</figcaption>
          </figure>
        </section>

        <section id="about-pandaw" className={styles.about} aria-labelledby="about-pandaw-title">
          <div className={styles.wrap}>
            <h2 id="about-pandaw-title">Luxury small ship river cruises in Asia</h2>
            <p>Pandaw has spent more than 30 years exploring Southeast Asia by river. Its 13 handcrafted ships sail in six countries. With a small number of cabins and shallow drafts, the ships offer attentive service and can reach waterways that larger vessels can’t navigate.</p>
            <ul aria-label="Pandaw awards" className={styles.awards}>
              {awards.map(([file, alt, width, height]) => <li key={file}><img src={`/pandaw/${file}`} alt={alt} width={width} height={height} loading="lazy" /></li>)}
            </ul>
            <a href="https://www.pandaw.com/awards" className={styles.textLink} target="_blank" rel="noopener noreferrer">See Pandaw’s awards <ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
        </section>

        <CruiseCatalog />
      </main>
      <footer className={`${styles.wrap} ${styles.footer}`}>
        <div><BrandLogo homeHref="/" /><p>Photos and maps courtesy of Pandaw.</p></div>
        <nav aria-label="Company information"><a href="/travel-disclosures">Travel disclosures</a><a href="/privacy">Privacy</a><a href="mailto:trung@cookieparadise.co">Email Trung</a></nav>
      </footer>
    </div>
  );
}
