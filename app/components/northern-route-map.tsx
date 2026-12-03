/* eslint-disable @next/next/no-img-element -- Accessible, locally hosted vector route map. */
export function NorthernRouteMap() {
  return <figure className="north-route-map">
    <a href="/travel/northern-vietnam-route.svg" target="_blank" rel="noopener noreferrer" className="north-map-image" aria-label="Open the Northern Vietnam route map at full size">
      <img src="/travel/northern-vietnam-route.svg" width={1000} height={950} loading="lazy" decoding="async" alt="Eight-day Northern Vietnam route, with a gold star marking the start in Hanoi: a craft-village excursion; Long Coc and Nghia Lo; Tu Le and Mu Cang Chai; return to Hanoi; then Tuan Chau Port, Lan Ha Bay and Cat Ba Island, returning to Hanoi’s Noi Bai Airport." />
    </a>
    <figcaption>
      <p>Hanoi → Long Coc → Nghia Lo → Tu Le → Mu Cang Chai → Hanoi → Lan Ha Bay &amp; Cat Ba → Hanoi airport.</p>
      <a href="/travel/northern-vietnam-route.svg" download>Download the route map</a>
    </figcaption>
  </figure>;
}
