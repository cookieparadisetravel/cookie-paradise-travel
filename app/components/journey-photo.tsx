export const photographs = {
  longBienDusk: {
    file: "long-bien-dusk", width: 1280, height: 1920,
    alt: "Motorcyclists cross Hanoi’s Long Bien Bridge under glowing streetlights at dusk.",
    place: "Hanoi", detail: "Long Bien Bridge at dusk",
    photographer: "Hạnh Kiều", source: "https://unsplash.com/photos/motorcyclists-on-long-bien-bridge-hanoi-Faaqgps74u8",
  },
  longBienDay: {
    file: "long-bien-day", width: 1280, height: 960,
    alt: "The red steel spans of Long Bien Bridge rise above the trees and rooftops of Hanoi.",
    place: "Day 2 · Hanoi", detail: "Long Bien Bridge",
    photographer: "Easy Lee", source: "https://unsplash.com/photos/long-bien-bridge-in-hanoi-vietnam-on-a-sunny-day-lv8HdNRQR8U",
  },
  phongNhaValley: {
    file: "phong-nha-valley", width: 1280, height: 960,
    alt: "A river winds past farms and steep limestone hills in the Phong Nha valley.",
    place: "Day 5 · Phong Nha", detail: "The river and limestone hills",
    photographer: "Florian Delée", source: "https://unsplash.com/photos/river-flows-through-a-lush-green-valley-with-mountains-4GvrRCL0OZU",
  },
  hienLuong: {
    file: "hien-luong-bridge", width: 1280, height: 802,
    alt: "Hien Luong Bridge stretches across the Ben Hai River at Vietnam’s former dividing line.",
    place: "Day 7 · Quang Tri", detail: "Hien Luong Bridge",
    photographer: "Rolf Müller", source: "https://commons.wikimedia.org/wiki/File:Benhairiver1.jpg",
    license: { label: "CC BY-SA 2.5 (cropped)", url: "https://creativecommons.org/licenses/by-sa/2.5/" },
  },
  skyline: {
    file: "ho-chi-minh-city", width: 1800, height: 1200,
    alt: "Ho Chi Minh City's illuminated waterfront skyline reflected in the river at night",
    place: "Ho Chi Minh City", detail: "City lights on the river",
    photographer: "Tat Linh Nguyen", source: "https://unsplash.com/photos/2z35CUCEg-Y",
  },
  mekong: {
    file: "mekong-delta", width: 1800, height: 2400,
    alt: "View from a wooden boat carrying passengers in conical hats through a palm-lined Mekong Delta waterway",
    place: "Mekong Delta", detail: "Life along the waterways",
    photographer: "Jil Beckmann", source: "https://unsplash.com/photos/eXF6L4RGjyU",
  },
  mekongSampan: {
    file: "mekong-delta-sampan", width: 1800, height: 1201,
    alt: "A woman in a conical hat rows a wooden sampan on a palm-lined Mekong Delta waterway",
    place: "Mekong Delta", detail: "A sampan on the delta’s waterways",
    photographer: "Vitaly Gariev", source: "https://www.pexels.com/photo/vietnamese-woman-rowing-boat-in-mekong-delta-36714001/",
  },
  hue: {
    file: "hue-citadel", width: 1800, height: 1200,
    alt: "The Imperial Citadel in Hue, with tiled roofs above its stone walls and moat",
    place: "Hue", detail: "Layers of imperial history",
    photographer: "Nguyen Minh", source: "https://unsplash.com/photos/lzjlYsMGYXg",
  },
  street: {
    file: "hoi-an-night", width: 1800, height: 2398,
    alt: "Hoi An shopfronts and a narrow street glowing with colorful lanterns after dark",
    place: "Hoi An", detail: "Old-town evenings",
    photographer: "Juup Schram", source: "https://unsplash.com/photos/oBu2jRDmMNk",
  },
  lanterns: {
    file: "hoi-an-lanterns", width: 1800, height: 2700,
    alt: "Colorful traditional lanterns hanging above a street in Hoi An at dusk",
    place: "Hoi An", detail: "A little lantern magic",
    photographer: "Kyle Thacker", source: "https://unsplash.com/photos/IeCSFQLc-Fs",
  },
  sedgeWeaving: {
    file: "hoi-an-sedge-weaving", width: 1800, height: 1200,
    alt: "Hands at a loom weaving sedge into a patterned mat in Hoi An",
    place: "Hoi An", detail: "Traditional sedge-mat weaving",
    photographer: "Proxodimec", source: "https://commons.wikimedia.org/wiki/File:Sedge_mat_manufacture_03.jpg",
    license: { label: "CC BY-SA 4.0 (cropped)", url: "https://creativecommons.org/licenses/by-sa/4.0/" },
  },
  fitBay: {
    file: "fit-ha-long-bay", width: 1800, height: 1218,
    alt: "Small boats on misty Ha Long Bay between towering limestone islands",
    place: "Ha Long Bay", detail: "Into the mist",
    photographer: "Warren", source: "https://unsplash.com/photos/boat-surrounder-by-islands--HtfdIHSbsE",
  },
  fitTerraces: {
    file: "fit-mu-cang-chai", width: 1800, height: 1201,
    alt: "Golden terraced rice fields in Mu Cang Chai with morning mist drifting over the hills",
    place: "Mu Cang Chai", detail: "Golden curves, quiet mornings",
    photographer: "Hoach Le Dinh", source: "https://unsplash.com/photos/rice-terraces-in-mu-cang-chai-PeRt3uMmjYM",
  },
  fitCafe: {
    file: "fit-hanoi-cafe", width: 1800, height: 2400,
    alt: "A Hanoi street cafe with warm lights, flower-covered balconies and parked scooters in the evening",
    place: "Hanoi", detail: "An evening pause",
    photographer: "Florian Schmid", source: "https://unsplash.com/photos/a-coffee-shop-with-flowers-and-lights-on-a-street-0sTDZrJ72i8",
  },
} as const;

export function JourneyPhoto({ photo, className = "", sizes = "(min-width: 1024px) 45vw, 100vw", priority = false }: {
  photo: keyof typeof photographs;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const image = photographs[photo];
  return <figure className={`journey-photo ${className}`}>
    <div className="journey-photo-frame">
      {/* Pre-sized local WebP files supply responsive images without a runtime image service. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/travel/${image.file}-1280.webp`}
        srcSet={[640, 1280, 1800].filter(width => width <= image.width).map(width => `/travel/${image.file}-${width}.webp ${width}w`).join(", ")}
        sizes={sizes} width={image.width} height={image.height}
        alt={image.alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
    </div>
    <figcaption>
      <span><strong>{image.place}</strong><span className="journey-photo-detail">{image.detail}</span></span>
      <span>
        <a href={image.source} target="_blank" rel="noopener noreferrer" aria-label={`Photo by ${image.photographer} (opens in a new tab)`}>Photo: {image.photographer}</a>
        {"license" in image && <> · <a href={image.license.url} rel="license">{image.license.label}</a></>}
      </span>
    </figcaption>
  </figure>;
}
