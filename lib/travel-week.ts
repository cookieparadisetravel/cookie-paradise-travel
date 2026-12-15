import issue from "./travel-week.json" with { type: "json" };

// Both Today views render the same dated edition. The publishing job replaces
// just the JSON, so a missed publication cannot relabel last week's stories.
const labels = { news: "Vietnam news", tip: "Sales tip", story: "Industry spotlight" };
const shortDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC", month: "short", day: "numeric", year: "numeric"
});

function printedDate(day: string) {
  const date = new Date(day + "T00:00:00Z");
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== day) return "";
  return shortDate.format(date);
}

export function readEdition(data: typeof issue) {
  const date = printedDate(data.weekOf);
  if (!date || new Date(data.weekOf + "T00:00:00Z").getUTCDay() !== 1) return null;
  const links = new Set<string>();
  const cards = [];
  for (const key of ["news", "tip", "story"] as const) {
    const item = data[key];
    if (!item || [item.title, item.summary, item.takeaway, item.source, item.url, item.published]
      .some(value=>typeof value!=="string" || !value.trim())) return null;
    const published = printedDate(item.published);
    if (!published || !URL.canParse(item.url)) return null;
    const link = new URL(item.url);
    if (link.protocol !== "https:" || link.username || link.password || links.has(link.href)) return null;
    links.add(link.href);
    cards.push({ key, label: labels[key], title: item.title, summary: item.summary,
      takeaway: item.takeaway, source: item.source, published, url: link.href });
  }
  return { date, cards };
}
export const edition = readEdition(issue);

export const readingStyle = `
.cpt-week{margin:32px 0 24px;scroll-margin-top:90px;color:#193c38;container-type:inline-size}
.cpt-week .week-heading{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:6px 14px;margin-bottom:15px}
.cpt-week .week-heading h2{font:normal 28px/1.2 Georgia,serif;margin:0;letter-spacing:-.45px}
.cpt-week .week-heading span{font-size:14px;color:#526864}
.cpt-week .week-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.cpt-week .week-grid article{--accent:#146456;--tint:#edf6f2;display:flex;flex-direction:column;min-width:0;background:white;border:1px solid #dce4df;border-top:3px solid var(--accent);border-radius:12px;margin:0;padding:21px;overflow-wrap:anywhere}
.cpt-week article.week-tip{--accent:#915024;--tint:#fbf3e8}
.cpt-week article.week-story{--accent:#435579;--tint:#eff2fa}
.cpt-week .week-category{color:var(--accent);font-size:12px;font-weight:700;letter-spacing:.095em;line-height:1.5;text-transform:uppercase}
.cpt-week .week-grid h3{font:normal 23px/1.18 Georgia,serif;letter-spacing:-.25px;margin:11px 0;color:#173935}
.cpt-week .week-grid p{font-size:16px;line-height:1.52;color:#344d48;margin:0 0 17px}
.cpt-week .week-grid .week-action{background:var(--tint);border-radius:8px;padding:12px 14px;font-size:15px;line-height:1.45;margin-top:auto}
.cpt-week .week-grid a{color:var(--accent);font-size:15px;font-weight:650;line-height:1.5;text-decoration:underline;text-underline-offset:3px}
.cpt-week .week-grid a:hover{text-decoration-thickness:2px}
.cpt-week .week-grid a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
.cpt-week .week-grid small{font-size:13px;font-weight:400;color:#536a64;display:block;margin-top:4px}
@container (max-width:800px){.cpt-week .week-grid{grid-template-columns:1fr}.cpt-week .week-grid article{padding:18px}}
@media(max-width:800px){.cpt-week .week-grid{grid-template-columns:1fr}}
`;
