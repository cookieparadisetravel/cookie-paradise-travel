// Be Vietnam Pro outlines keep the two lines and cookie aligned at any zoom.
import { companyName, travelCompany } from "./wordmark";

export const brandTagline = "Take a bite of Việt Nam!";

export function BrandLogo({ footer = false, surface = "light", tagline = false, homeHref }: { footer?: boolean; surface?: "light" | "dark"; tagline?: boolean; homeHref?: string }) {
  const logo = <svg
    className={`company-logo${footer ? " company-logo--footer" : ""}`}
    viewBox="-4 -4 4247 574" width={4247} height={574}
    role="img" aria-label="Cookie Paradise Travel Company"
    fill={surface === "dark" ? "#f7f4ee" : "#1c1917"} fillRule="evenodd"
  >
    <path d={companyName} />
    <path d={travelCompany} />
  </svg>;
  const wordmark = homeHref ? <a href={homeHref} aria-label="Cookie Paradise Travel Company home">{logo}</a> : logo;
  if (!tagline) return wordmark;
  return <span className={`brand-signature brand-signature--${surface}`}>
    {wordmark}
    <span className="brand-signature__tagline">{brandTagline}</span>
  </span>;
}
