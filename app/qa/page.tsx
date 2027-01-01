import { photographs } from "../components/journey-photo";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { QaSchedule } from "../components/qa-session-panel";
import { QaIntakeFlow } from "../components/qa-intake-section";
import { QaIntakeForm } from "../components/qa-intake-form";
import { TravelMobileHeader } from "../components/travel-mobile-header";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import styles from "../components/qa-sessions.module.css";

export const dynamic = "force-dynamic";

export const metadata = publicPageMetadata({
  title: "Free Online Q&A Sessions | Cookie Paradise Travel Company",
  description: "Join a free 45-minute Google Meet Q&A with Trung Le, trip planner at Cookie Paradise Travel Company. See the next dates for Discover Southern Vietnam, Discover Northern Vietnam and the 14-day North to South trip.",
  path: "/qa",
});

const navigationLinks = <>
  <a href="/southern-vietnam">Southern Vietnam</a>
  <a href="/northern-vietnam">Northern Vietnam</a>
  <a href="/vietnam-north-to-south">North to South</a>
</>;

export default function QaPage() {
  const nowIso = new Date().toISOString();
  const photo = photographs.mekongSampan;
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#qa-main">Skip to content</a>
      <TravelMobileHeader action={<a href="#qa-dates">See dates</a>}>{navigationLinks}</TravelMobileHeader>
      <header className="travel-desktop-header">
        <div className="site-header-bar mx-auto flex min-h-20 max-w-[96rem] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <BrandLogo surface="light" tagline homeHref="/" />
          <nav className="site-header-nav hidden items-center justify-end gap-x-4 text-sm font-semibold xl:flex" aria-label="Main navigation">
            {navigationLinks}
          </nav>
        </div>
      </header>
      <main id="qa-main" className={styles.pageMain}>
        <section className={styles.intro}>
          <div className={styles.welcome}>
            <p className={styles.kicker}>Free Q&amp;A &nbsp;|&nbsp; 45 minutes &nbsp;|&nbsp; Google Meet</p>
            <h1 className={styles.title}><em>Ask me about a</em> Vietnam trip</h1>
            <p>Bring your questions about meals, pace or the route. I host a free Q&amp;A for each itinerary every month.</p>
            <p className={styles.local}>I plan your trip. An experienced tour leader guides your group in Vietnam.</p>
            <p className={styles.kicker}>Trung Le &nbsp;|&nbsp; Your trip planner</p>
          </div>
          <figure>
            <div className={styles.frame}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="travel-bite" src="/travel/mekong-delta-sampan-1280.webp"
                srcSet="/travel/mekong-delta-sampan-640.webp 640w, /travel/mekong-delta-sampan-1280.webp 1280w, /travel/mekong-delta-sampan-1800.webp 1800w"
                sizes="(max-width: 880px) 90vw, (max-width: 1400px) 54vw, 744px"
                alt={photo.alt} width={photo.width} height={photo.height} fetchPriority="high" />
            </div>
            <figcaption>Mekong Delta, Vietnam · <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.photographer} / Pexels</a></figcaption>
          </figure>
        </section>
        <QaIntakeFlow>
          <QaSchedule nowIso={nowIso} formHref="#guide" afterFirstMonth={<QaIntakeForm />} />
        </QaIntakeFlow>
      </main>
      <footer className={styles.pageMain} style={{ paddingTop: 0 }}>
        <BrandLogo footer surface="light" homeHref="/" />
        <p className={styles.note}>Cookie Paradise Travel Company · Columbus, Indiana</p>
        <FooterPhone />
        <p className={styles.note}><a href="mailto:trung@cookieparadise.co">trung@cookieparadise.co</a></p>
      </footer>
    </div>
  );
}
