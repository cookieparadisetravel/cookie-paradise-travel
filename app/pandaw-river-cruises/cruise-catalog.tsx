"use client";

/* The partner images and route maps are locally hosted and pre-optimized. */
/* eslint-disable @next/next/no-img-element */
import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Clock3, MapPin, Search } from "lucide-react";
import { categories, cruises, cruiseDuration } from "./cruises";
import { itineraries } from "./itineraries";
import { BookingRequestForm } from "./booking-request-form";
import { PandawGallery } from "./pandaw-gallery";
import styles from "./pandaw.module.css";

const durationOptions = [
  ["", "All durations"], ["short", "3–7 nights"], ["medium", "8–10 nights"], ["long", "11+ nights"],
] as const;

const sortOptions = [
  ["recommended", "Recommended"], ["price-low", "Price: low to high"], ["price-high", "Price: high to low"],
  ["duration", "Shortest first"],
] as const;

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", trailingZeroDisplay: "stripIfInteger" });

function matchesDuration(nights: readonly number[], duration: string) {
  return nights.some(count => duration === "" || (duration === "short" && count <= 7)
    || (duration === "medium" && count >= 8 && count <= 10) || (duration === "long" && count >= 11));
}

export function CruiseCatalog({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [duration, setDuration] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("recommended");
  const [requestedCruise, setRequestedCruise] = useState("");
  const search = query.trim().toLowerCase();
  const results = cruises.filter(cruise => matchesDuration(cruise.nights, duration)
    && (!category || cruise.category === category)
    && [cruise.title, cruise.route, cruise.waterways, ...cruise.ships].join(" ").toLowerCase().includes(search));

  if (sort === "price-low") results.sort((a, b) => a.fare - b.fare);
  if (sort === "price-high") results.sort((a, b) => b.fare - a.fare);
  if (sort === "duration") results.sort((a, b) => a.nights[0] - b.nights[0]);

  return (
    <>
      <section id="cruises" className={styles.wrap} aria-labelledby="cruise-title">
        <div className={styles.sectionIntro}>
          <h2 id="cruise-title">Find your Mekong cruise</h2>
          <p>Compare the routes, ships, and nights aboard to find the sailing that fits your trip.</p>
        </div>
        <div className={styles.filters} aria-label="Filter cruises">
          <label className={styles.control}>Search cruises
            <span className={styles.search}><Search size={18} aria-hidden="true" />
              <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cruise, place, or ship" />
            </span>
          </label>
          <label className={styles.control}>Duration
            <select value={duration} onChange={event => setDuration(event.target.value)}>
              {durationOptions.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
          <label className={styles.control}>Cruise type
            <select value={category} onChange={event => setCategory(event.target.value)}>
              <option value="">All cruise types</option>
              {categories.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className={styles.control}>Sort by
            <select value={sort} onChange={event => setSort(event.target.value)}>
              {sortOptions.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
        </div>
        <div className={styles.results}>
          <p role="status">{results.length} {results.length === 1 ? "cruise" : "cruises"}</p>
          {(query || duration || category || sort !== "recommended") && (
            <button type="button" onClick={() => { setQuery(""); setDuration(""); setCategory(""); setSort("recommended"); }}>Reset filters</button>
          )}
        </div>

        {results.length === 0 && <p className={styles.empty}>No cruises match those filters. Try a different search or reset the filters.</p>}
        <div className={styles.cards}>
          {results.map(cruise => (
            <article className={styles.card} key={cruise.id} aria-labelledby={`title-${cruise.id}`}>
              <div className={`${styles.cardImage} travel-bite`}>
                <img
                  src={`/pandaw/${cruise.photoFile ?? cruise.id}-photo-480.webp`}
                  srcSet={(cruise.photoWidths ?? [480, 800, 1120]).map(width => `/pandaw/${cruise.photoFile ?? cruise.id}-photo-${width}.webp ${width}w`).join(", ")}
                  sizes="(max-width: 680px) calc(100vw - 2rem), 368px"
                  alt={cruise.photoAlt}
                  width={480}
                  height={Math.round(480 / (cruise.photoAspectRatio ?? 1))}
                  loading="lazy"
                  decoding="async"
                  style={cruise.photoPosition ? { objectPosition: cruise.photoPosition } : undefined}
                />
              </div>
              <div className={styles.cardBody}>
                <p className={styles.eyebrow}>{cruise.category}</p>
                <h3 id={`title-${cruise.id}`}>{cruise.title}</h3>
                <ul className={styles.facts} aria-label="Cruise at a glance">
                  <li><Clock3 size={16} aria-hidden="true" /> {cruiseDuration(cruise)}</li>
                  <li><MapPin size={16} aria-hidden="true" /> {cruise.route}</li>
                </ul>
                <p className={styles.description}>{cruise.description}</p>
                <details className={styles.accordion}>
                  <summary>Route map <ChevronDown size={17} aria-hidden="true" /></summary>
                  <a href={`/pandaw/${cruise.id}-map.webp`} target="_blank" rel="noopener noreferrer" aria-label={`Open the ${cruise.title} route map full size`}>
                    <img src={`/pandaw/${cruise.id}-map.webp`} alt={cruise.mapCaption} loading="lazy" />
                  </a>
                  <p>{cruise.mapCaption}</p>
                </details>
                <details className={styles.accordion}>
                  <summary>View itinerary &amp; ships <ChevronDown size={17} aria-hidden="true" /></summary>
                  <ul>{cruise.highlights.map(text => <li key={text}>{text}</li>)}</ul>
                  <p><strong>Waterways:</strong> {cruise.waterways}</p>
                  <p><strong>Ships:</strong> {cruise.ships.join(", ")}</p>
                  <h4 className={styles.itineraryLabel}>{itineraries[cruise.id].label}</h4>
                  <ol className={styles.itineraryDays}>
                    {itineraries[cruise.id].days.map(([place, activity]) => (
                      <li key={`${place}-${activity}`}><strong>{place}</strong><span>{activity}</span></li>
                    ))}
                  </ol>
                  <p>Stops may change with river conditions or sailing direction. Ask Trung for the schedule for your departure.</p>
                </details>
              </div>
              <div className={styles.cardAction}>
                <p className={styles.fare}><span>From</span> <strong>{dollars.format(cruise.fare)}</strong> <span>USD per person</span></p>
                <a href="#request-booking" onClick={() => setRequestedCruise(cruise.id)} className={styles.button} aria-label={`Request booking for ${cruise.title}`}>
                  Request booking <ArrowRight size={15} aria-hidden="true" />
                </a>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.fareNote}>Pandaw’s published starting fares in USD are for reference. Routes, cabins, availability, and fares vary by sailing. Trung will confirm the current details with you.</p>
      </section>

      <PandawGallery />

      {children}

      <section id="request-booking" className={styles.requestSection} aria-labelledby="request-title">
        <div className={`${styles.wrap} ${styles.requestInner}`}>
          <div>
            <h2 id="request-title">Request a booking</h2>
            <p>Tell Trung which cruise you’re considering, your preferred dates, and how many people are traveling. He’ll check available sailings and cabins with Pandaw and follow up with you.</p>
          </div>
          <BookingRequestForm cruise={requestedCruise} setCruise={setRequestedCruise} />
        </div>
      </section>
    </>
  );
}
