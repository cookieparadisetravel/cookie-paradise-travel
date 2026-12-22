/* eslint-disable @next/next/no-img-element -- The partner logo is a locally hosted asset. */
import { TravelMobileHeader } from "../components/travel-mobile-header";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "../components/brand-logo";
import styles from "./pandaw.module.css";

export function PandawHeader({ children }: { children: ReactNode }) {
  const partnerLogo = <img className={styles.pandawLogo} src="/pandaw/logo.png" alt="Pandaw River Expeditions" width={1170} height={420} />;
  const mobilePartner = (
    <div className={styles.mobilePartner}>
      <span className={styles.mobilePartnerMark}>
        <span className="sr-only">Featuring </span>
        <X className={styles.mobilePartnerSymbol} size={16} strokeWidth={1.25} aria-hidden="true" />
        {partnerLogo}
      </span>
    </div>
  );
  return <>
    <TravelMobileHeader label="Pandaw cruise navigation" partnerBrand={mobilePartner}>{children}</TravelMobileHeader>
    <header className={`${styles.header} travel-desktop-header`}>
      <div className={`${styles.wrap} ${styles.headerInner}`}>
        <div className={styles.brands} aria-label="Cookie Paradise Travel Company and Pandaw">
          <BrandLogo tagline homeHref="/" />
          {partnerLogo}
        </div>
        <nav aria-label="Pandaw cruise navigation">{children}</nav>
      </div>
    </header>
  </>;
}
