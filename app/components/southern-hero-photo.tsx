import { photographs } from "./journey-photo";

export function SouthernHeroPhoto() {
  const { file, width, height, alt } = photographs.lanterns;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Serve the photographer's pre-sized WebP images.
    <img
      src={`/travel/${file}-1800.webp`}
      srcSet={`/travel/${file}-640.webp 640w, /travel/${file}-1280.webp 1280w, /travel/${file}-1800.webp 1800w`}
      sizes="100vw" width={width} height={height} alt={alt} fetchPriority="high"
      className="absolute inset-0 -z-20 h-full w-full object-cover"
    />
  );
}
