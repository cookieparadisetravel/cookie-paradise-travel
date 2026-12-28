"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { galleryGroups } from "./gallery-photos";
import styles from "./pandaw-gallery.module.css";

const photos = galleryGroups.flatMap(group => group.photos.map(photo => ({ ...photo, group: group.name })));
const groupLinks = galleryGroups.map(group => ({
  name: group.name,
  first: photos.findIndex(photo => photo.group === group.name),
}));

export function PandawGallery() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setVisible(!document.hidden);
    const frame = window.requestAnimationFrame(() => {
      updateMotion();
      updateVisibility();
    });
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.25), { threshold: 0.25 });
    if (track.current) observer.observe(track.current);
    return () => {
      window.cancelAnimationFrame(frame);
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
      observer.disconnect();
    };
  }, []);

  const scrollToPhoto = useCallback((next: number, animate: boolean) => {
    const rail = track.current;
    if (!rail) return;
    rail.scrollTo({ left: rail.clientWidth * next, behavior: animate && !reducedMotion ? "smooth" : "instant" });
  }, [reducedMotion]);

  const rotating = playing && inView && visible && !reducedMotion && !hovered;
  useEffect(() => {
    if (!rotating) return;
    const next = (index + 1) % photos.length;
    const timer = window.setTimeout(() => scrollToPhoto(next, next !== 0), 5500);
    return () => window.clearTimeout(timer);
  }, [index, rotating, scrollToPhoto]);

  function select(next: number) {
    setPlaying(false);
    const target = (next + photos.length) % photos.length;
    scrollToPhoto(target, Math.abs(target - index) === 1);
  }

  const photo = photos[index];
  return (
    <section
      id="pandaw-gallery"
      className={styles.gallery}
      aria-roledescription="carousel"
      aria-labelledby="pandaw-gallery-title"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={event => { if (event.target.matches(":focus-visible")) setPlaying(false); }}
    >
      <h2 id="pandaw-gallery-title" className={styles.title}>Pandaw photo gallery</h2>
      <div className={styles.groups} role="group" aria-label="Gallery sections">
        {groupLinks.map(group => (
          <button key={group.name} type="button" onClick={() => select(group.first)} aria-current={photo.group === group.name ? "true" : undefined}>
            {group.name}
          </button>
        ))}
      </div>
      <div
        id="pandaw-gallery-photos"
        className={styles.track}
        ref={track}
        onTouchStart={() => setPlaying(false)}
        onScroll={event => {
          const rail = event.currentTarget;
          const next = Math.round(rail.scrollLeft / rail.clientWidth);
          setIndex(Math.max(0, Math.min(next, photos.length - 1)));
        }}
      >
        {photos.map((slide, i) => (
          <div key={slide.file} className={styles.slide} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${photos.length}`} aria-hidden={i !== index}>
            {/* Licensed partner photos are stored as responsive WebP assets. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="travel-bite"
              src={`/pandaw/gallery/${slide.file}-${slide.variants[0]}.webp`}
              srcSet={slide.variants.map(width => `/pandaw/gallery/${slide.file}-${width}.webp ${width}w`).join(", ")}
              sizes="(max-width: 680px) calc(100vw - 2rem), (max-width: 944px) calc(100vw - 3rem), 896px"
              alt={slide.alt}
              width={slide.width}
              height={slide.height}
              loading="lazy"
              decoding="async"
            />
          </div>
        ))}
      </div>
      <div className={styles.bar}>
        <div className={styles.caption} aria-live={rotating ? "off" : "polite"} aria-atomic="true">
          <strong>{photo.caption}</strong>
          <span>{index + 1} / {photos.length}</span>
        </div>
        <div className={styles.controls} role="group" aria-label="Gallery controls">
          <button type="button" onClick={() => select(index - 1)} aria-label="Previous photo" aria-controls="pandaw-gallery-photos"><ChevronLeft size={21} aria-hidden="true" /></button>
          <button type="button" onClick={() => select(index + 1)} aria-label="Next photo" aria-controls="pandaw-gallery-photos"><ChevronRight size={21} aria-hidden="true" /></button>
          {!reducedMotion && (
            <button type="button" onClick={() => setPlaying(value => !value)} aria-label={playing ? "Pause slideshow" : "Play slideshow"} aria-controls="pandaw-gallery-photos">
              {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
