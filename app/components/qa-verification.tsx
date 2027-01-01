"use client";

import { useEffect, useRef, useState } from "react";
import { loadTurnstileScript } from "./turnstile";
import styles from "./qa-intake-form.module.css";

export function QaVerification({ action, onToken }: {
  action: "qa_draft" | "qa_intake" | "booking_inquiry" | "pandaw_request";
  onToken: (value: string) => void;
}) {
  const widget = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let id: string | undefined;
    function failed() {
      if (active) { onToken(""); setError(true); }
    }
    void loadTurnstileScript().then(() => {
      if (!active || !widget.current) return;
      if (!window.turnstile) return failed();
      id = window.turnstile.render(widget.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "0x4AAAAAAFFgsW7CiOEkimz7",
        action, theme: "light", size: widget.current.clientWidth < 300 ? "compact" : "flexible",
        callback: value => { if (active) { onToken(value); setError(false); } },
        "expired-callback": () => { if (active) onToken(""); },
        "error-callback": failed,
      });
    }).catch(failed);
    return () => { active = false; if (id) window.turnstile?.remove(id); };
  }, [action, onToken, retry]);
  return <>
    <div ref={widget} className={styles.turnstile} aria-label="Human verification" />
    {error && <p role="alert" className={styles.error}>Verification couldn’t load.{" "}
      <button type="button" className={styles.calendar} onClick={() => { setError(false); setRetry(n => n + 1); }}>Try again</button>
    </p>}
  </>;
}
