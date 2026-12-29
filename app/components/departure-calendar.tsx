import type { ReactNode } from "react";
import { ArrowUpRight, CalendarDays, ChevronDown } from "lucide-react";
import { formatUsd } from "@/lib/trip-availability";
import { departureYears, southernMealUpgradeUsd, tripCalendar, tripInquiry, tripPages, type TripKey } from "@/lib/trip-calendar";
import styles from "./departure-calendar.module.css";

type Props =
  | { trip: "all" | "winter" | "northern" | "inDepth"; referral?: string; children?: never }
  | { trip: "southern"; referral?: string; children: ReactNode };

const routes = Object.keys(tripPages) as TripKey[];

export function DepartureCalendar({ trip, referral, children }: Props) {
  const route = trip === "winter" ? "southern" : trip;
  return (
    <section className={styles.calendar} id="departures" aria-labelledby="departure-options-title">
      <div className={styles.heading}>
        <h2 id="departure-options-title">{trip === "winter" ? "December departures" : "Departure dates"}</h2>
        <span>All dates are local to Vietnam.</span>
      </div>
      {departureYears.map(year => {
        const groups = (route === "all" ? routes : [route]).map(key => ({
          key,
          dates: tripCalendar[key][year].filter(d => trip !== "winter" || d.departure.startsWith(year + "-12-")),
        }));
        const count = groups.reduce((sum, group) => sum + group.dates.length, 0);
        return (
          <details className={styles.year} key={year} id={`departures-${year}`}>
            <summary>
              <CalendarDays className={styles.icon} aria-hidden="true" />
              <span className={styles.label}><strong>{year}</strong>
                <span>{count} {count === 1 ? "departure" : "departures"}</span>
              </span>
              <span className={styles.action}>
                <span className={styles.view}>View dates</span><span className={styles.hide}>Hide dates</span>
                <ChevronDown aria-hidden="true" size={21} />
              </span>
            </summary>
            <div className={styles.body}>
              {year === 2028 && trip !== "inDepth" && <p className={styles.note}>
                Prices are per traveler sharing a room. International airfare is extra.
                {trip === "winter" && " All meals are included."}
              </p>}
              {trip === "southern" && year === 2027 ? children : groups.map(({ key, dates }) => (
                <div key={key} className={styles.group}>
                  {trip === "all" && <h3><a href={tripPages[key].path + "#departures"}>{tripPages[key].title} <ArrowUpRight size={20} aria-hidden="true" /></a></h3>}
                  {year === 2028 && key === "southern" && trip !== "winter" && (
                    <p className={styles.note}>On trips from February through August, add all meals for <b>{formatUsd(southernMealUpgradeUsd)}</b> per traveler. December includes all meals.</p>
                  )}
                  {year === 2028 && key === "inDepth" && (
                    <p className={styles.note}>{trip === "all"
                      ? "Contact Trung for Vietnam In-Depth pricing."
                      : "We’re finalizing 2028 prices. Email Trung about your preferred dates for pricing and availability."}</p>
                  )}
                  {trip === "all" ? (
                    <ul className={styles.overview}>
                      {dates.map(d => <li key={d.departure}>{d.dateRange}
                        {d.inquiryPriceUsd !== undefined && <span className={styles.price}> {formatUsd(d.inquiryPriceUsd)}</span>}
                      </li>)}
                    </ul>
                  ) : (
                    <ul className={styles.list}>
                      {dates.map(d => (
                        <li key={d.departure}>
                          <strong>{d.dateRange}</strong>
                          {d.inquiryPriceUsd !== undefined && <span className={styles.price}>{formatUsd(d.inquiryPriceUsd)}</span>}
                          {trip === "winter" && year === 2027
                            ? <a href="#price">See price and request a seat</a>
                            : <a aria-label={`Email Trung about ${d.dateRange}`} href={tripInquiry(key, d, referral)}>Email Trung <ArrowUpRight aria-hidden="true" size={18} /></a>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
