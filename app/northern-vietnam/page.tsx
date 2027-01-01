/* eslint-disable @next/next/no-html-link-for-pages -- Native navigation matches the existing production site. */
/* eslint-disable @next/next/no-img-element -- Local responsive WebP photographs. */
import { tripCalendar, tripInquiry } from "@/lib/trip-calendar";
import { DepartureCalendar } from "../components/departure-calendar";
import { TravelMobileHeader } from "../components/travel-mobile-header";
import { cookies } from "next/headers";
import { FooterPhone } from "@/app/components/footer-phone";
import { BrandLogo } from "../components/brand-logo";
import { NorthernRouteMap } from "../components/northern-route-map";
import { ReferralBrand, ReferralProvider } from "../components/referral-brand";
import { getSalonPartner, REFERRAL_COOKIE } from "@/lib/salon-referrals";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { consultationBookingUrl } from "@/lib/consultation";
import { QaItineraryCta } from "../components/qa-session-panel";
import { QaIntakeFlow } from "../components/qa-intake-section";
import { QaPhotoBite } from "../components/qa-photo-bite";
import { QaIntakeForm } from "../components/qa-intake-form";
import "./northern-vietnam.css";

export const dynamic = "force-dynamic";
export const metadata = publicPageMetadata({
  title: "Discover Northern Vietnam | 2027 & 2028 Departures | Cookie Paradise Travel",
  description: "Explore Hanoi, craft villages, Long Coc tea hills and Mu Cang Chai rice terraces, then sleep on Lan Ha Bay. Compare 2027 and 2028 dates for eight days with 4–8 travelers.",
  path: "/northern-vietnam",
  image: "/travel/fit-mu-cang-chai-1800.webp",
  imageAlt: "Golden rice terraces and morning mist in Mu Cang Chai, Northern Vietnam",
});

const days = [
  {
    number: 1, place: "Hanoi", title: "Meet Hanoi, from its old streets to its evening table.",
    intro: "Arrive in Vietnam’s capital and settle into the rhythm of the city.",
    activities: [
      "Meet your guide at Noi Bai International Airport for the private transfer to your hotel, approximately 50 minutes.",
      "Explore the Temple of Literature and Hoa Lo Museum, then walk the Old Quarter’s narrow streets and stop for egg coffee or Vietnamese iced coffee. The guided city visit takes about 3½ hours.",
      "Spend the evening around Long Bien Bridge and Phung Hung Street. Visit the railway cafe area where current access rules allow, enjoy Hanoi’s signature turmeric fish dish, cha ca, and a local dessert, then stroll around Hoan Kiem Lake. A vegetarian dinner alternative is available.",
    ],
    note: "Day 1 sightseeing depends on your flight arrival. Confirm flights with Trung before booking; the sequence may be adjusted with the local team to retain key experiences.",
    meals: "Dinner", stay: "Hanoi", pace: "City walking · arrival transfer about 50 minutes",
  },
  {
    number: 2, place: "Hanoi & craft villages", title: "Watch everyday materials become something beautiful.",
    intro: "Meet the families and artisans keeping traditional crafts alive outside Hanoi.",
    activities: [
      "Leave around 8:30 a.m. for Chuong Village. Visit its communal house and meet a local family to see the careful steps involved in making a Vietnamese conical hat.",
      "Continue to Quang Phu Cau to follow incense production from bamboo preparation and dyeing to the finished sticks. Colorful drying displays depend on conditions on the day.",
      "Share a family-prepared lunch in a historic village, then explore its traditional houses, pagoda, courtyards and communal wells on foot or by bicycle. Return to Hanoi around 3 p.m., with the rest of the day free.",
    ],
    note: "Village markets and outdoor craft activity vary with local schedules and weather.",
    meals: "Breakfast & lunch", stay: "Hanoi", pace: "Village walking · optional cycling",
  },
  {
    number: 3, place: "Long Coc & Nghia Lo", title: "Follow the tea hills into the mountains.",
    intro: "Trade the city for rounded tea hills, rice valleys and traditional stilt houses.",
    activities: [
      "Depart Hanoi around 8 a.m. and travel to Long Coc. Walk to the Horseshoe viewpoint for views across the tea plantations and surrounding hills.",
      "Visit a Muong family’s home to learn how tea leaves are dried and hand-rolled over an open fire, then enjoy a freshly brewed cup.",
      "Continue to the Nghia Lo valley, surrounded by rice fields, mountains and Thai villages. Settle into your accommodation for a relaxed evening.",
    ],
    note: "Dinner is on your own tonight. Restaurant choices in the mountain towns are more limited than in Hanoi.",
    meals: "Breakfast & lunch", stay: "Nghia Lo", pace: "2–3 km walking · about 5½ hours driving in two stages",
  },
  {
    number: 4, place: "Tu Le & Mu Cang Chai", title: "Walk among the terraces of the harvest season.",
    intro: "Travel through Tu Le and over Khau Pha Pass to the rice terraces of Mu Cang Chai.",
    activities: [
      "Stroll through Tu Le’s hamlets and rice fields, where stilt houses, farm work and livestock are part of daily life. Stop for lunch at a local restaurant.",
      "Cross scenic Khau Pha Pass with stops to take in the valleys along the Photographer’s Road.",
      "Set out from La Pan Tan on an approximately 5 km trek to Mam Xoi Hill, known for its rounded terraces. Visit a Hmong village before returning to your hotel in the late afternoon.",
    ],
    note: "Walking includes 2–3 km around Tu Le and a separate 5 km terrace trek. Routes can be adapted to fitness and conditions; suitable walking shoes are essential.",
    meals: "Breakfast & lunch", stay: "Mu Cang Chai", pace: "7–8 km walking in total · about 2½ hours driving",
  },
  {
    number: 5, place: "Mu Cang Chai", title: "Take the village paths, then sit down to lunch.",
    intro: "A fuller day on foot brings you closer to the landscape and Hmong culture.",
    activities: [
      "Head toward Kim Noi around 8 a.m. Walk downhill past rice terraces, viewpoints, small waterfalls and villages on an approximately 9 km route, taking about three hours.",
      "Finish with a steep uphill walk of about 15 minutes to a Hmong home. Share lunch, learn about the house and local traditions, listen to traditional music and join a batik workshop with a local Hmong woman.",
      "Return to your hotel in the middle of the afternoon, with time to rest and enjoy the mountain setting.",
    ],
    note: "For groups of 7–8 travelers, the larger coach cannot reach the trailhead. Local motorbike taxis provide the round-trip transfer over the final approximately 6 km each way. Discuss your comfort with this before booking. Wet conditions may change the route.",
    meals: "Breakfast & lunch", stay: "Mu Cang Chai", pace: "9 km trek (about 5.6 miles) · mostly downhill, with a steep final climb",
  },
  {
    number: 6, place: "Mu Cang Chai to Hanoi", title: "Take one last look at the mountain valleys.",
    intro: "Enjoy breakfast and a little free time before the journey back to Hanoi.",
    activities: [
      "Leave around 9 a.m. and travel through winding mountain roads, forest and terraced countryside, with lunch included along the way.",
      "Arrive back in Hanoi in the late afternoon or early evening. Your evening is free for dinner and rest before the bay cruise.",
    ],
    note: "This is the longest driving day: approximately 305 km and eight hours, depending on road and weather conditions.",
    meals: "Breakfast & lunch", stay: "Hanoi", pace: "Long travel day · about 8 hours driving",
  },
  {
    number: 7, place: "Lan Ha Bay", title: "Watch the limestone islands drift past.",
    intro: "Leave the road behind for an overnight cruise on Lan Ha Bay.",
    activities: [
      "Travel from Hanoi to Tuan Chau Port, approximately 2½ hours. Board around midday, settle into your cabin and enjoy lunch while sailing between limestone islands.",
      "Explore the Dark and Bright Cave area by kayak or a locally rowed bamboo boat, then return for swimming if conditions permit.",
      "Enjoy sunset on deck. Choose a cooking demonstration or guided tour of the vessel, then sit down to dinner. Later, try squid fishing with the crew or simply relax on board.",
    ],
    note: "The cruise is shared with other passengers. Sailing routes, water activities and the daily schedule depend on the cruise operator and weather.",
    meals: "Breakfast, lunch & dinner", stay: "On board in Lan Ha Bay", pace: "About 2½ hours driving · optional water activities",
  },
  {
    number: 8, place: "Cat Ba Island & departure", title: "Start on the water. Leave with a different view.",
    intro: "Enjoy a final morning on the bay before your return to Hanoi’s airport.",
    activities: [
      "Begin with a light breakfast and optional tai chi on the sundeck. Visit Trung Trang Cave on Cat Ba Island with the cruise team.",
      "Return to pack, check out of your cabin and enjoy brunch before the transfer back to Tuan Chau Port, scheduled around 11 a.m.",
      "Meet your guide and driver for the transfer to Noi Bai International Airport. Planned arrival is around 2 p.m.; confirm a suitably timed international flight with Trung before purchasing.",
    ],
    note: "Brunch is the final included meal. Dinner and meals after the airport drop-off are not included.",
    meals: "Light breakfast & brunch", stay: "Departure day", pace: "Cave visit · airport transfer",
  },
];

const hotels = [
  ["Hanoi", "3 nights", "Heritage Ham Long Hotel", "Room from Premium Deluxe"],
  ["Nghia Lo", "1 night", "Muong Lo Retreat", "Double Balcony Room"],
  ["Mu Cang Chai", "2 nights", "Garrya Mu Cang Chai", "Deluxe Room"],
  ["Lan Ha Bay", "1 night", "Indochine Cruise", "Junior Suite Cabin"],
];

export default async function NorthernVietnamPage() {
  const partner = getSalonPartner((await cookies()).get(REFERRAL_COOKIE)?.value);
  const referral = partner ? `${partner.name} (${partner.code})` : undefined;
  const emailHref = tripInquiry("northern", undefined, referral);
  const septemberHref = tripInquiry("northern", tripCalendar.northern[2027][0], referral);

  const navigationLinks = <><a href="#departures">Dates</a><a href="#journey">Itinerary</a><a href="#price">Price &amp; meals</a><a href="#before-you-go">Trip pace</a></>;
  return <ReferralProvider partner={partner}><main className="north-page">
    <a className="north-skip" href="#north-main">Skip to content</a>
    <TravelMobileHeader partnerBrand={partner && <ReferralBrand header />} action={<a href="#qa-session">Join a free Q&amp;A</a>}>
      {navigationLinks}
    </TravelMobileHeader>
    <header className="north-header travel-desktop-header">
      <div className="north-wrap north-header-inner">
        <div className="north-brand"><BrandLogo surface="light" tagline homeHref="/" /><ReferralBrand header /></div>
        <nav aria-label="Northern Vietnam navigation">{navigationLinks}<a className="north-button" href="#qa-session">Join a free Q&amp;A</a></nav>
      </div>
    </header>

    <section className="north-hero" id="north-main" aria-labelledby="north-title">
      <img src="/travel/fit-mu-cang-chai-1800.webp" srcSet="/travel/fit-mu-cang-chai-640.webp 640w, /travel/fit-mu-cang-chai-1280.webp 1280w, /travel/fit-mu-cang-chai-1800.webp 1800w" sizes="100vw" width={1800} height={1201} alt="Sunlight and mist across the golden rice terraces of Mu Cang Chai" fetchPriority="high" />
      <div className="north-wrap north-hero-copy">
        <p className="north-kicker">2027 &amp; 2028 · 4–8 travelers</p>
        <h1 id="north-title">Discover<br /><em>Northern Vietnam.</em></h1>
        <p>Walk the rice terraces. Meet the makers.<br className="north-desktop-break" /> Wake up on the bay.</p>
        <a href="#journey" className="north-button">Explore the eight days</a>
      </div>
      <a className="north-hero-credit" href="https://unsplash.com/photos/rice-terraces-in-mu-cang-chai-PeRt3uMmjYM" target="_blank" rel="noopener noreferrer">Mu Cang Chai · Photo: Hoach Le Dinh</a>
    </section>

    <section className="north-facts" aria-label="Trip at a glance"><div className="north-wrap">
      <div><strong>8 days / 7 nights</strong><span>2027 &amp; 2028 departures</span></div>
      <div><strong>4–8 travelers</strong><span>A Cookie Paradise Travel Company host &amp; local guide</span></div>
      <div><strong>$2,925 per person in 2027</strong><span>Shared room · Vietnam e-visa included</span></div>
      <div><strong>Hanoi round trip</strong><span>International airfare extra</span></div>
    </div></section>

    <QaIntakeFlow>
    <QaItineraryCta trip="northern" nowIso={new Date().toISOString()} formHref="#guide" />

    <DepartureCalendar trip="northern" referral={referral} />

    <section className="north-wrap north-section north-intro" aria-labelledby="north-intro-title">
      <div>
        <p className="north-kicker">From city streets to mountain paths</p>
        <h2 id="north-intro-title">See the north<br />{" "}<em>at ground level.</em></h2>
        <figure>
          <img
            src="/travel/quang-phu-cau-incense-1080.webp"
            srcSet="/travel/quang-phu-cau-incense-600.webp 600w, /travel/quang-phu-cau-incense-1080.webp 1080w"
            sizes="(max-width: 720px) calc(100vw - 40px), (max-width: 1000px) calc(45vw - 49px), (max-width: 1264px) calc(45vw - 69px), 500px"
            width={1080} height={720}
            alt="An artisan arranges fans of bright pink incense sticks to dry in Quang Phu Cau."
            loading="lazy" decoding="async"
          />
          <figcaption>
            Quang Phu Cau · <a href="https://commons.wikimedia.org/wiki/File:Incense_in_Vietnam.jpg" target="_blank" rel="noopener noreferrer">Photo: Tran Tuan Viet</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="license noopener noreferrer">CC BY-SA 4.0</a>
          </figcaption>
        </figure>
      </div>
      <div><p className="north-lead">Sip egg coffee in Hanoi. Roll tea leaves with a Muong family. Follow the paths through Mu Cang Chai’s rice terraces, then share lunch and try batik in a Hmong home.</p><p>This eight-day journey pairs hands-on cultural visits with time outdoors, finishing with a night on Lan Ha Bay. Your hotels, local guide, transport and scheduled experiences are arranged, with free evenings along the way.</p><p className="north-route">Hanoi · Long Coc · Nghia Lo · Tu Le · Mu Cang Chai · Lan Ha Bay</p></div>
    </section>

    <section className="north-stories" aria-label="Two sides of the journey"><div className="north-wrap north-story-grid">
      <article className="north-city-story"><figure><img src="/travel/fit-hanoi-cafe-1280.webp" srcSet="/travel/fit-hanoi-cafe-640.webp 640w, /travel/fit-hanoi-cafe-1280.webp 1280w" sizes="(min-width: 800px) 35vw, 100vw" width={1800} height={2400} alt="A flower-covered Hanoi cafe glowing at dusk" loading="lazy" /><figcaption><a href="https://unsplash.com/photos/a-coffee-shop-with-flowers-and-lights-on-a-street-0sTDZrJ72i8" target="_blank" rel="noopener noreferrer">Hanoi · Photo: Florian Schmid</a></figcaption></figure><h3>Stay curious in Hanoi.</h3><p>Old Quarter walks, egg coffee, a cha ca dinner and visits to conical-hat and incense artisans introduce you to the capital and its surrounding villages.</p></article>
      <article className="north-bay-story"><div><p className="north-kicker">A night on the water</p><h2>Let the journey<br /><em>slow down on the bay.</em></h2><p>After the mountain days, settle into your cruise cabin. Explore by kayak or bamboo boat, enjoy dinner on board and begin the next morning with tai chi or a quiet moment on deck.</p></div><figure><img src="/travel/fit-ha-long-bay-1280.webp" srcSet="/travel/fit-ha-long-bay-640.webp 640w, /travel/fit-ha-long-bay-1280.webp 1280w, /travel/fit-ha-long-bay-1800.webp 1800w" sizes="(min-width: 800px) 55vw, 100vw" width={1800} height={1218} alt="Boats framed by limestone islands in Ha Long Bay" loading="lazy" /><figcaption><a href="https://unsplash.com/photos/boat-surrounder-by-islands--HtfdIHSbsE" target="_blank" rel="noopener noreferrer">Ha Long Bay · Photo: Warren</a></figcaption></figure></article>
    </div></section>

    <section id="journey" className="north-wrap north-section" aria-labelledby="journey-title">
      <div className="north-section-heading"><div><p className="north-kicker">Your daily itinerary</p><h2 id="journey-title">Eight days,<br /><em>with room to look closer.</em></h2></div><p>Open each day for the activities, included meals and overnight stop. Walking distances and driving times help you picture the pace.</p></div>
      <NorthernRouteMap />
      <div className="north-days">{days.map(day => <details key={day.number} className="north-day" open={day.number === 1}>
        <summary><span className="north-day-date"><strong>Day {day.number}</strong></span><span className="north-day-heading"><span>{day.place}</span><strong>{day.title}</strong></span><span className="north-expand" aria-hidden="true">+</span></summary>
        <div className="north-day-content"><p className="north-lead">{day.intro}</p><ul>{day.activities.map(activity => <li key={activity}>{activity}</li>)}</ul>
          {day.number === 5 && <p><a className="underline underline-offset-4" href="/stories/hmong-batik">A skirt drawn in beeswax · How Hmong batik is made</a></p>}
          <dl className="north-day-facts"><div><dt>Included meals</dt><dd>{day.meals}</dd></div><div><dt>Overnight</dt><dd>{day.stay}</dd></div><div><dt>Activity &amp; travel</dt><dd>{day.pace}</dd></div></dl><p className="north-note">{day.note}</p></div>
      </details>)}</div>
    </section>

    <section id="price" className="north-pricing north-section" aria-labelledby="price-title"><div className="north-wrap north-price-grid">
      <div><p className="north-kicker">2027 price &amp; inclusions</p><h2 id="price-title">Your trip,<br /><em>clearly priced.</em></h2><p className="north-lead">{tripCalendar.northern[2027][0].dateRange}<br />A small group of 4–8 paying travelers.</p><p>Travel with a Cookie Paradise Travel Company host and an English-speaking local guide. The overnight cruise is shared with other passengers.</p><p>Ask Trung about room availability, flight timing and the booking terms before arranging your flights.</p></div>
      <div className="north-price-panel"><p>Per traveler, sharing a room</p><p className="north-price">$2,925</p><p>Vietnam e-visa assistance and fee included.</p><div className="north-single"><strong>Prefer your own room?</strong><span>Single supplement: <b>+$510</b></span><span>Total with a private room: $3,435</span></div><a href={septemberHref} className="north-button">Ask about September 2027</a><p className="north-note">International airfare is additional. Rooms and cruise cabins are subject to availability.</p></div>
    </div><div className="north-wrap north-inclusions"><div><h3>Included in the trip price</h3><ul><li>Six hotel nights and one overnight cruise, sharing a double or twin room/cabin.</li><li>Seven breakfasts, six lunches, two dinners and one brunch.</li><li>Private air-conditioned ground transport and scheduled airport transfers.</li><li>A Cookie Paradise Travel Company host, an English-speaking local guide, and scheduled activities and entry fees.</li><li>The tea-making visit, village experiences, batik workshop and planned boat activities.</li><li>Vietnam e-visa assistance and fee, a refillable water bottle and drinking-water refills.</li></ul></div><div><h3>Budget separately for</h3><ul><li>International flights to and from Hanoi.</li><li>Breakfast and lunch on arrival day, dinners on Days 2–6, and meals after brunch on departure day.</li><li>Drinks other than those expressly included in an experience, gratuities, travel insurance and personal expenses.</li><li>Optional airport assistance, early check-in, late check-out or extra transfers outside the agreed arrangements.</li></ul><p className="north-note">Arrival transfers during Hanoi’s restricted coach hours may require a smaller vehicle and an extra charge. Trung will check this against your flights.</p></div></div>
    <div className="north-wrap north-meals"><h3>See exactly which meals are included.</h3><p>Drinks remain extra unless expressly included in an experience.</p><div className="north-table-scroll"><table><caption>Meals by day</caption><thead><tr><th scope="col">Day</th><th scope="col">Breakfast</th><th scope="col">Lunch / brunch</th><th scope="col">Dinner</th></tr></thead><tbody>{days.map(day => <tr key={day.number}><th scope="row">Day {day.number}</th><td>{day.number === 1 ? "On your own" : day.number === 8 ? "Light breakfast" : "Included"}</td><td>{day.number === 1 ? "On your own" : day.number === 8 ? "Brunch included" : "Included"}</td><td>{day.number === 1 || day.number === 7 ? "Included" : day.number === 8 ? "After airport drop-off" : "On your own"}</td></tr>)}</tbody></table></div><p className="north-note">Tell Trung about dietary needs before booking. The cruise needs dietary requests at least seven days before arrival.</p></div></section>

    <section className="north-wrap north-section" aria-labelledby="stay-title"><div className="north-section-heading"><div><p className="north-kicker">Where you’ll stay</p><h2 id="stay-title">City comfort.<br /><em>Mountain views. A cabin on the bay.</em></h2></div><p>Planned accommodations are listed below. Your final confirmation will identify the hotels, cruise and room categories secured for your departure; comparable alternatives may be used.</p></div><div className="north-stays">{hotels.map(([place, nights, name, room]) => <article key={place}><p className="north-kicker">{place} · {nights}</p><h3>{name}</h3><p>{room}</p></article>)}</div></section>

    <section id="before-you-go" className="north-practical north-section" aria-labelledby="pace-title"><div className="north-wrap"><div className="north-section-heading"><div><p className="north-kicker">Is this your kind of trip?</p><h2 id="pace-title">Come ready<br /><em>to walk and explore.</em></h2></div><p>This is an active cultural journey with mountain walking and long drives. Talk with Trung about your mobility, fitness and comfort with motorbike transfers before booking.</p></div><div className="north-practical-grid">
      <div><h3>Walking &amp; terrain</h3><p>Day 4 includes approximately 7–8 km of walking across two outings. Day 5 includes a 9 km trek, largely downhill, followed by a steep uphill approach to lunch. Trails can be uneven or slippery. Routes can be adjusted, but the trip is not designed around limited mobility.</p></div>
      <div><h3>Travel days &amp; local conditions</h3><p>Expect about 5½ hours driving on Day 3 and eight hours on Day 6. For groups of 7–8, local motorbike taxis connect the coach with the Day 5 trailhead. Facilities at some rural stops are basic, and restaurant choices are limited.</p></div>
      <div><h3>Autumn weather</h3><p>The trip is timed for rice-terrace scenery, though crop color and harvest dates vary. September can also bring heavy rain and tropical storms. Roads, treks and the cruise may change with conditions. Our team closely monitors local forecasts, and the itinerary may be adjusted on the ground to ensure the safest and most enjoyable experience for the journey.</p></div>
    </div></div></section>

    <section id="ask-trung" className="north-wrap north-section north-contact" aria-labelledby="contact-title"><div className="north-planner-photo"><img src="/travel/trung-north-planner.webp" alt="Trung Le at the Cookie Paradise bakery trailer in Columbus, Indiana" width={1440} height={1080} loading="lazy" /><QaPhotoBite /></div><div><p className="north-kicker">Planned by Trung, in Columbus, Indiana</p><h2 id="contact-title">Let’s talk<br /><em>about your trip north.</em></h2><p className="north-lead">I grew up in Yen Bai in northern Vietnam. This journey brings you into the mountains, village life and landscapes of that part of the country.</p><p>Ask me about the walks, your room, what to pack or how to time your flights. We’ll work through the details before you commit.</p><div className="north-actions"><a href="#qa-session" className="north-button">Join a free online Q&amp;A</a><a href={emailHref} className="north-email">Email Trung about this trip</a></div><p className="north-note">No obligation to book. Prefer a private conversation? <a href={consultationBookingUrl} target="_blank" rel="noopener noreferrer">Book a 30-minute call</a>.</p></div></section>

    <QaIntakeForm sectioned defaultTrip="northern" />
    </QaIntakeFlow>

    <footer className="north-footer"><div className="north-wrap"><div><BrandLogo surface="dark" homeHref="/" /><p>Cookie Paradise Travel Company LLC<br />Columbus, Indiana</p><FooterPhone /></div><nav aria-label="Footer navigation"><a href="/vietnam">Discover Southern Vietnam</a><a href="/private-vietnam-tours">Private Vietnam trips</a><a href="/privacy">Privacy</a><a href="/travel-disclosures">Travel disclosures &amp; booking information</a></nav></div></footer>
  </main></ReferralProvider>;
}
