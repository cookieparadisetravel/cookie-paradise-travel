import type { ReactNode } from "react";
import styles from "./about-trung.module.css";

export function AboutTrung({ children }: { children: ReactNode }) {
  return (
    <section id="about-trung" className={styles.profile} aria-labelledby="about-trung-title">
      {/* eslint-disable-next-line @next/next/no-img-element -- Pre-optimized local portrait. */}
      <img className="travel-bite" src="/trung-le.webp" alt="Trung Le at his yellow Cookie Paradise bakery trailer" width={960} height={1280} loading="lazy" />
      <div>
        <p className={styles.role}>Founder, Cookie Paradise Travel Company</p>
        <h2 id="about-trung-title">About Trung</h2>
        <div className={styles.story}>{children}</div>
      </div>
    </section>
  );
}
