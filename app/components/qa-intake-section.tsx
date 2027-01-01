import { QaIntakeForm } from "./qa-intake-form";
import type { QaIntakeTrip } from "@/lib/qa-intake";
import styles from "./qa-sessions.module.css";

export function QaIntakeSection({
  trip = "undecided",
  id = "guide",
}: {
  trip?: QaIntakeTrip;
  id?: string;
}) {
  return (
    <section className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={styles.inner}>
        <h2 id={`${id}-title`} className={styles.title}>Tell Trung about your trip</h2>
        <QaIntakeForm id={id} defaultTrip={trip} />
      </div>
    </section>
  );
}
