/* eslint-disable @next/next/no-img-element -- These are locally hosted partner images. */
import { ContactFooter } from "@/app/components/footer-phone";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { pandawAwardsPath, pandawPath } from "../cruises";
import { PandawHeader } from "../pandaw-brand";
import styles from "../pandaw.module.css";
import awardsStyles from "./awards.module.css";

export const metadata = publicPageMetadata({
  title: "Pandaw River Cruise Awards | Cookie Paradise Travel",
  description: "See the World Cruise Awards, Condé Nast Traveler, Tripadvisor, and Cruise Critic honors awarded to Pandaw.",
  path: pandawAwardsPath,
  image: "/pandaw/awards-hero.webp",
  imageAlt: "A Pandaw ship moored on a sandbank at dusk",
});

const awards = [
  {
    year: 2026,
    entries: [
      ["World Cruise Awards", "World’s Best River Cruise Line", "world-best.png"],
      ["World Cruise Awards", "Asia’s Best River Cruise Line", "asia-best.png"],
      ["World Cruise Awards", "Asia’s Best River Cruise Ship", "award-asia-ship-2026.webp"],
      ["World Cruise Awards", "Asia’s Best River Cruise Suite", "award-asia-suite-2026.webp"],
      ["Tripadvisor", "Travelers’ Choice", "tripadvisor.png"],
    ],
  },
  { year: 2024, entries: [["USA TODAY 10Best", "Readers’ Choice, No. 5 Best River Cruise Line", "usa-today.webp"]] },
  {
    year: 2023,
    entries: [
      ["World Cruise Awards", "World’s Best River Cruise Suite", "award-world-suite-2023.webp"],
      ["Condé Nast Traveler", "Readers’ Choice, Top Cruise Lines", "conde-nast.webp"],
    ],
  },
  {
    year: 2020,
    entries: [
      ["Tripadvisor", "Travelers’ Choice", "award-tripadvisor-2020.webp"],
      ["Cruise Critic", "Best River Cruise Line for Adventure", "award-critic-adventure-2020.webp"],
      ["Cruise Critic", "Best River Cruise Line for Solo Travelers", "award-critic-solo-2020.webp"],
    ],
  },
  { year: 2019, entries: [["Tripadvisor", "Certificate of Excellence", "award-tripadvisor-2019.webp"]] },
  { year: 2018, entries: [["Cruise Critic", "Best River Cruise Line", "award-critic-line-2018.webp"]] },
  {
    year: 2017,
    entries: [
      ["Cruise Critic", "Best River Cruise Line for Adventure", "award-critic-adventure-2017.webp"],
      ["Cruise Critic", "Best River Cruise Line for Solo Travelers", "award-critic-solo-2017.webp"],
    ],
  },
] as const;

export default function PandawAwardsPage() {
  const requestPath = `${pandawPath}#request-booking`;
  const cruiseListPath = `${pandawPath}#cruises`;
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#pandaw-awards">Skip to content</a>
      <PandawHeader>
        <a href={cruiseListPath}>Compare cruises</a>
        <a href={requestPath}>Request booking</a>
      </PandawHeader>
      <main id="pandaw-awards">
        <section className={`${styles.wrap} ${awardsStyles.intro}`} aria-labelledby="awards-title">
          <div className={awardsStyles.introCopy}>
            <a className={styles.textLink} href={pandawPath}><ArrowLeft size={15} aria-hidden="true" /> Back to Pandaw cruises</a>
            <h1 id="awards-title">Pandaw’s river cruise awards</h1>
            <p>For more than 30 years, Pandaw has taken travelers along Asia’s waterways on small, handcrafted ships. These honors recognize its ships, suites, and river journeys.</p>
            <p>All awards shown here were earned by Pandaw, the operator of the cruises.</p>
          </div>
          <figure className="travel-bite">
            <img src="/pandaw/awards-hero.webp" alt="A Pandaw river ship moored on a sandbank at dusk" width={1200} height={500} fetchPriority="high" />
          </figure>
        </section>

        <div className={`${styles.wrap} ${awardsStyles.timeline}`}>
          {awards.map(({ year, entries }) => (
            <section className={awardsStyles.year} key={year} aria-labelledby={`awards-${year}`}>
              <h2 id={`awards-${year}`}>{year}</h2>
              <ul className={awardsStyles.grid}>
                {entries.map(([organization, title, image]) => (
                  <li className={awardsStyles.award} key={title}>
                    <img src={`/pandaw/${image}`} alt="" width={100} height={100} loading="lazy" />
                    <div><p>{organization}</p><h3>{title}</h3></div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <section className={awardsStyles.close}>
          <div className={styles.wrap}>
            <h2>Find your Pandaw cruise</h2>
            <div className={awardsStyles.actions}>
              <a href={cruiseListPath} className={styles.button}>Compare cruises <ArrowRight size={16} aria-hidden="true" /></a>
              <a href={requestPath} className={`${styles.button} ${styles.outline}`}>Request booking</a>
            </div>
          </div>
        </section>
      </main>
      <ContactFooter />
    </div>
  );
}
