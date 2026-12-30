"use client";

/* eslint-disable @next/next/no-img-element -- Use the original, locally hosted photographs for the article and enlarged view. */
import { useRef } from "react";

type StoryPhotoProps = { src: string; alt: string; cover?: boolean; label?: string };

export function StoryPhoto({ src, alt, cover = false, label }: StoryPhotoProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <a
        href={src}
        className={label ? "zoom original" : "zoom"}
        aria-label={label || "Enlarge image. " + alt}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (!dialog.current?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          dialog.current.showModal();
        }}
      >
        {label || <img src={src} alt={alt} width={cover ? 960 : 1080} height={cover ? 479 : 1350}
          loading={cover ? "eager" : "lazy"} fetchPriority={cover ? "high" : "auto"} />}
      </a>
      <dialog ref={dialog} aria-label="Full image" onClick={() => dialog.current?.close()}>
        <button type="button">Close</button>
        <img src={src} alt={alt} loading="lazy" />
      </dialog>
    </>
  );
}
