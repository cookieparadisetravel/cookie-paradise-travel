"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import styles from "./qa-intake-form.module.css";

// Use the Q&A form's typography, controls and progress bar. Each inquiry
// keeps its own answers and decides when a request can be submitted.
export function IntakeProgress({ step, steps, vietnamese = false }: {
  step: number; steps: readonly string[]; vietnamese?: boolean;
}) {
  const top = useRef<HTMLDivElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    const node = top.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    const dialog = node.closest('[role="dialog"]');
    if (dialog) dialog.scrollTop = 0;
    else node.scrollIntoView({ block: "start", behavior: "instant" });
  }, [step]);

  return <div className={styles.stepTop} ref={top} tabIndex={-1}>
    <div className={styles.stepLine} aria-live="polite" aria-atomic="true">
      <span className={styles.kicker}>{vietnamese ? `Bước ${step + 1} trên ${steps.length}` : `Step ${step + 1} of ${steps.length}`}</span>
      <span>{steps[step]}</span>
    </div>
    <progress aria-label={vietnamese ? "Tiến độ điền thông tin" : "Inquiry progress"} value={step + 1} max={steps.length} />
  </div>;
}

export function IntakeChoice({ children, selected, onChoose }: {
  children: ReactNode; selected: boolean; onChoose: () => void;
}) {
  return <button type="button" aria-pressed={selected} onClick={onChoose}>
    <span>{children}</span><ArrowRight size={19} aria-hidden="true" />
  </button>;
}

export function IntakeActions({ back, choice, label, busy, disabled, vietnamese = false }: {
  back?: () => void; choice?: boolean; label?: string; busy?: boolean; disabled?: boolean; vietnamese?: boolean;
}) {
  return <div className={styles.controls}>
    {back && <button type="button" className={styles.back} disabled={busy} onClick={back}>
      <ArrowLeft size={18} aria-hidden="true" /> {vietnamese ? "Quay lại" : "Back"}
    </button>}
    {!choice && <button className={styles.primary} type="submit" disabled={busy || disabled}>
      {label ?? (vietnamese ? "Tiếp tục" : "Continue")} {!busy && <ArrowRight size={19} aria-hidden="true" />}
    </button>}
  </div>;
}
