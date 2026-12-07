"use client";

import { useEffect } from "react";

// Printed material and earlier campaigns link straight to sections of the former homepage.
const southernSections = new Set(["#pricing", "#included", "#itinerary", "#daily-schedule",
  "#about", "#faq", "#guide", "#get-guide", "#departure-options-title", "#itinerary-title",
  "#trung-value-title", "#private-travel-title"]);

export function LegacyTourLinks() {
  useEffect(() => {
    function routeSection() {
      const { hash, search } = window.location;
      if (southernSections.has(hash)) window.location.replace("/southern-vietnam" + search + hash);
    }
    routeSection();
    window.addEventListener("hashchange", routeSection);
    return () => window.removeEventListener("hashchange", routeSection);
  }, []);
  return null;
}
