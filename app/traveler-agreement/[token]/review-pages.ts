import type { AgreementDocument, AgreementSection } from "@/lib/traveler-agreement";

export type ReviewPage = {
  stage: string;
  title: string;
  sections: AgreementSection[];
  summary?: NonNullable<AgreementDocument["executiveSummary"]>["items"];
};

// Paginate the invitation's own snapshot. Never reconstruct the legal text from a newer version.
export function reviewPages(agreement: AgreementDocument) {
  const pages: ReviewPage[] = [];
  const summary = agreement.executiveSummary;
  if (summary) {
    for (let i = 0; i < summary.items.length; i += 6) {
      pages.push({
        stage: "Overview", title: i ? "Trip coverage and responsibilities" : "Booking and cancellation summary", sections: [],
        summary: summary.items.slice(i, i + 6),
      });
    }
  }

  let stage = "Overview";
  let page: ReviewPage | undefined;
  function start(title: string) {
    page = { stage, title, sections: [] };
    pages.push(page);
    return page;
  }

  const breaks = new Map([
    ["5. Installment payments", "Installments and final payment"],
    ["6. Missed and failed payments", "Missed payments and price changes"],
    ["18. Conduct.", "Conduct and insurance"],
    ["27. State seller-of-travel", "Minors, emergencies and photo permission"],
    ["31. Assignment", "Assignment and electronic records"],
    ["3. Road safety.", "Safety on the road and during activities"],
  ]);

  // Keep subheadings with their paragraphs and split longer sections at clause boundaries.
  for (const section of agreement.sections) {
    const heading = section.heading;
    if (heading === "Agreement") stage = "Booking";
    if (heading === "Traveler responsibilities") stage = "Responsibilities";
    if (heading.startsWith("Appendix")) stage = "Appendices";
    const upgrade = heading.startsWith("Selected upgrade") && page?.title === "Trip summary";
    if (!page || (section.level === 1 && !upgrade) || heading === "Health accessibility and fitness to travel" || heading === "Events beyond reasonable control") {
      page = start(heading);
    }
    let part: AgreementSection = { ...section, blocks: [] };
    page.sections.push(part);
    for (const block of section.blocks) {
      const text = block.type === "paragraph" ? block.segments.map(segment => segment.text).join("") : "";
      const nextTitle = [...breaks].find(([prefix]) => text.startsWith(prefix))?.[1];
      if (part.blocks.length && nextTitle) {
        page = start(nextTitle);
        part = { ...section, blocks: [] };
        page.sections.push(part);
      }
      part.blocks.push(block);
    }
  }
  return pages;
}
