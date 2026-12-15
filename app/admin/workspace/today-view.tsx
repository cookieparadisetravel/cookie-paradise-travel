import { edition, readingStyle } from "@/lib/travel-week";
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Inbox, Users } from "lucide-react";
import { FlightWatchCard } from "./flight-watch";
import { PersonalizeButton, PhotoSlideshow, QuoteSlideshow } from "./inspiration";
import { IdeasPanel } from "./writing";
import type { workspaceOverview } from "@/lib/admin-overview";
import type { WorkspaceIdea } from "@/lib/workspace-writing";
export function TodayView({overview,date,ideas}:{overview:ReturnType<typeof workspaceOverview>;date:string;ideas:WorkspaceIdea[]|null}){
  const {metrics,actions,guideReview}=overview;
  const dayLabel=(day:string)=>new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"America/Indiana/Indianapolis"});
  return <main className="ws-page"><div className="ws-heading"><div><p className="ws-eyebrow">{date}</p><h1>Good to see you, Trung.</h1><p className="ws-muted">A clear mind. A meaningful day. One step closer.</p></div><PersonalizeButton/></div><PhotoSlideshow/>
    <div className="ws-section-heading"><h2>Your journey at a glance</h2><span>Across your leads</span></div>
    <section className="ws-stats" aria-label="Sales overview">{[{label:"Leads",value:metrics.guides,note:guideReview?`${guideReview} to review`:"Lead inbox",icon:Inbox},{label:"Consultations booked",value:metrics.calls,note:"Recorded consultations",icon:CalendarDays},{label:"Bookings started",value:metrics.started,note:"Active booking inquiries",icon:ClipboardList},{label:"Reserved travelers",value:metrics.reservedTravelers,note:"Production bookings",icon:Users}].map(stat=><a href={stat.label === "Bookings started" || stat.label === "Reserved travelers" ? "/admin/bookings" : "/admin/inquiries"} className="ws-stat" key={stat.label}><span>{stat.label}<stat.icon size={17}/></span><div><strong>{stat.value}</strong><small>{stat.note}</small></div></a>)}</section>
    <FlightWatchCard/>
    <div className="ws-today-columns"><section className="ws-agenda"><div className="ws-panel-heading"><div><h2>Make today count</h2><p className="ws-muted">Your next steps, in order of attention.</p></div><span className="ws-pill">{actions.filter(action=>action.due).length} due</span></div>{actions.slice(0,5).map(action=><a className="ws-task" href={action.href} key={action.id}><span className="ws-task-icon"><ClipboardList size={17}/></span><span className="ws-task-copy"><strong>{action.label}</strong><small>{action.name}</small></span><span className={`ws-task-date ${action.due?"is-due":""}`}>{action.date?dayLabel(action.date):"Review"}</span><ChevronRight size={15}/></a>)}{!actions.length&&<div className="ws-empty"><h3>You’re up to date.</h3><p>Review your leads or make room for the next conversation.</p></div>}<div className="ws-panel-footer"><span>Indiana dates{actions.length>5?` · ${actions.length} open actions`:""}</span><a href="/admin/inquiries">All leads <ArrowRight size={14}/></a></div></section><QuoteSlideshow/></div>
    {edition && <section className="cpt-week" id="weekly-reading" aria-labelledby="weekly-heading">
      <style>{readingStyle}</style>
      <div className="week-heading"><h2 id="weekly-heading">This week in travel</h2><span>Week of {edition.date}</span></div>
      <div className="week-grid">{edition.cards.map(item=><article key={item.key} className={`week-${item.key}`}>
        <span className="week-category">{item.label}</span>
        <h3>{item.title}</h3>
        <p>{item.summary}</p>
        <p className="week-action">{item.takeaway}</p>
        <div><a href={item.url} target="_blank" rel="noopener noreferrer"
          aria-label={`Read ${item.title} at ${item.source} (opens in a new tab)`}>{item.source} <span aria-hidden="true">↗</span></a>
          <small>{item.published}</small>
        </div>
      </article>)}</div>
    </section>}
    <IdeasPanel initialIdeas={ideas}/>
    <div className="ws-next-chapter ws-inspiration-element"><img src="/workspace/hoi-an.webp" alt="Lanterns in Hội An at night"/><div><p className="ws-eyebrow">THE NEXT CHAPTER</p><h3>Discover Southern Vietnam</h3><p>June 1, 2027 · Hosted small-group travel</p></div><a href="/admin/inquiries" className="ws-icon" aria-label="View trip leads"><ArrowRight/></a></div>
  </main>;
}
