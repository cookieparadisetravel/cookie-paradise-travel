"use client";

import { createContext, useState, type ReactNode } from "react";
import type { QaSession } from "@/lib/qa-sessions";

// One intake per page. A session can offer its own position for that same
// form, without introducing another Turnstile widget or a second draft.
type Placement = { session: QaSession; target: HTMLDivElement; link: HTMLAnchorElement };
export const IntakePlacement = createContext<{
  active: Placement | null;
  setActive: React.Dispatch<React.SetStateAction<Placement | null>>;
} | null>(null);

export function QaIntakeFlow({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<Placement | null>(null);
  return <IntakePlacement.Provider value={{ active, setActive }}>{children}</IntakePlacement.Provider>;
}

