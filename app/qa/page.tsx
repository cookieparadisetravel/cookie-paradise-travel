import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { QaSchedule } from "../components/qa-session-panel";
import { QaIntakeSection } from "../components/qa-intake-section";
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
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#qa-main">Skip to content</a>
      <TravelMobileHeader action={<a href="#qa-main">See dates</a>}>{navigationLinks}</TravelMobileHeader>
      <header className="travel-desktop-header">
        <div className="site-header-bar mx-auto flex min-h-20 max-w-[96rem] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <BrandLogo surface="light" tagline homeHref="/" />
          <nav className="site-header-nav hidden items-center justify-end gap-x-4 text-sm font-semibold xl:flex" aria-label="Main navigation">
            {navigationLinks}
          </nav>
        </div>
      </header>
      <main id="qa-main" className={styles.pageMain}>
        <p className={styles.kicker}>Free Q&amp;A sessions</p>
        <h1 className={styles.title}>Ask Trung about a Vietnam trip</h1>
        <p className={styles.lead}>
          Join a free 45-minute Q&amp;A on Google Meet. Cookie Paradise Travel Company holds one session for each itinerary each month.
        </p>
        <p className={styles.note}>
          Trung Le is the trip planner. An experienced tour leader leads the group in Vietnam. Times are listed in Eastern Time.
        </p>
        <QaSchedule nowIso={nowIso} formHref="#guide" afterFirstMonth={<QaIntakeSection />} />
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
