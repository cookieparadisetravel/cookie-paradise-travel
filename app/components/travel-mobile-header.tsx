import type { ReactNode } from "react";
import { BrandLogo } from "./brand-logo";
import { MobileMenu } from "./mobile-menu";
import styles from "./travel-mobile-header.module.css";

export function TravelMobileHeader({ children, action, partnerBrand, label }: {
  children: ReactNode;
  action?: ReactNode;
  partnerBrand?: ReactNode;
  label?: string;
}) {
  return (
    <header className={styles.header} data-travel-mobile-header>
      <BrandLogo tagline homeHref="/" />
      <MobileMenu label={label} action={action}>{children}</MobileMenu>
      {partnerBrand && <div className={styles.partner}>{partnerBrand}</div>}
    </header>
  );
}
