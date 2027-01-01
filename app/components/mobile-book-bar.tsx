"use client";

import { useEffect, useState } from "react";
import { upcomingQaSessions } from "@/lib/qa-sessions";

import type { TripAvailabilityValue } from "./trip-availability";

export function MobileBookBar({ availability }: { availability: TripAvailabilityValue }) {
  const [visible, setVisible] = useState(false);
  const [meetUrl, setMeetUrl] = useState(() => upcomingQaSessions(new Date(), "southern", 1)[0]?.meetUrl);

  useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;

    const observer = new IntersectionObserver(([entry]) => {
      setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMeetUrl(upcomingQaSessions(new Date(), "southern", 1)[0]?.meetUrl);
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-[var(--navy)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-white shadow-[0_-8px_24px_rgba(0,0,0,0.18)] md:hidden"
    >
      <div className="mx-auto max-w-md">
        <p className="mb-2 text-center text-xs leading-5 text-white/85">{availability?.full ? "2027 is full · Ask about 2028" : "Free 45-minute Q&A · Google Meet"}</p>
        {meetUrl ? (
          <a
            href={meetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-[var(--gold)] px-6 py-3 text-center text-[17px] font-semibold text-[var(--ink)]"
          >
            Join a free online Q&amp;A
          </a>
        ) : (
          <a href="#qa-session" className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-[var(--gold)] px-6 py-3 text-center text-[17px] font-semibold text-[var(--ink)]">
            See Q&amp;A dates
          </a>
        )}
      </div>
    </div>
  );
}
