/* eslint-disable @next/next/no-html-link-for-pages -- Use the same native navigation as the itinerary. */
import { BrandLogo } from "@/app/components/brand-logo";
import { publicPageMetadata } from "@/lib/public-page-metadata";
import { StoryPhoto } from "./story-photo";
import "./story.css";

export const metadata = publicPageMetadata({
  title: "A skirt drawn in beeswax | Hmong batik in Northern Vietnam",
  description: "See how Hmong women draw patterns in beeswax and dye hemp with indigo, then try the wax pen with a family in Mu Cang Chai on Day 5 of Discover Northern Vietnam.",
  path: "/stories/hmong-batik",
  image: "https://cookieparadisetravel.com/stories/hmong-batik/Hmong-Hoa-Batik-Skirt-Tuyen-Quang-1976.jpg",
  imageAlt: "A pleated Hmong Hoa batik skirt from Tuyen Quang, 1976."
});

export default function BatikStory() {
 return <div id="top" className="batik-story">
<header><div className="wrap bar">
<a className="brand" href="/"><BrandLogo /><span>Vietnam travels, made easy</span></a>
<nav aria-label="In this story"><a href="#wax">The craft</a><a href="#workshop">The workshop</a><a href="#credits">Photo credits</a></nav>
</div></header>
<main className="wrap"><article aria-labelledby="title">
<div className="spread opening"><div className="copy"><div className="headline">
<p className="place">Hmong batik<span>Northern Vietnam</span></p>
<h1 id="title">A skirt drawn in beeswax</h1><p className="lead">A skirt like this can take months to make. And the pattern starts out invisible.</p>
</div><div className="intro"><p>High in the mountains of northern Vietnam, Hmong women still make their clothes the way their grandmothers did. It starts with hemp, grown, stripped, spun and woven by hand into a stiff, pale cloth.</p></div></div><figure className="art wide"><StoryPhoto src="/stories/hmong-batik/Hmong-Hoa-Batik-Skirt-Tuyen-Quang-1976.jpg" alt="A Hmong Hoa skirt spread into a fan. Fine pale batik patterns follow the indigo pleats above a border of red, blue and pink panels." cover /><figcaption>Hmong Hoa skirt from Tuyen Quang, 1976. Batik, embroidery and appliqué on hemp. Vietnamese Women’s Museum, Hanoi.</figcaption></figure></div>
<section className="spread chapter" id="wax" aria-labelledby="title-0">
 <div className="copy"><div className="headline"><h2 id="title-0">A copper pen, no stencil</h2></div>
 <div className="body"><p>Then comes the part that feels like magic.</p>
<p>With a tiny copper pen dipped in melted beeswax, they draw straight onto the cloth. No stencil, no sketch. Spirals, crosses, little squares, patterns whose meanings are passed down from mother to daughter.</p></div></div>
 <figure className="art"><StoryPhoto src="/stories/hmong-batik/hmong-batik-slide-2-v2.jpg" alt="Brown wax lines form crosses, squares and spirals on pale cloth. The text reads “Beeswax drawn with a copper pen, freehand, no sketch.”"  /></figure></section>
<section className="spread chapter" id="indigo" aria-labelledby="title-1">
 <div className="copy"><div className="headline"><h2 id="title-1">The blue gets deeper</h2></div>
 <div className="body"><p>The cloth goes into a vat of indigo, a dye made from a plant grown right in the village and left to ferment. Dip, dry, dip again. Over days, sometimes weeks, the blue gets deeper each time.</p>
<p>The last step is warm water. The wax melts away, and the pattern you couldn’t see appears, pale against the deep blue.</p>
<p>Nothing here is printed or rushed. One skirt can last decades.</p></div></div>
 <figure className="art"><StoryPhoto src="/stories/hmong-batik/hmong-batik-slide-3-v2.jpg" alt="A square of indigo cloth with pale repeating patterns. The text reads “Indigo. Dip, dry, repeat. Hot water, and the pattern appears.”"  /></figure></section>
<section className="spread chapter" id="workshop" aria-labelledby="title-2">
 <div className="copy"><div className="headline"><p className="place">Day 5  ·  Mu Cang Chai</p><h2 id="title-2">Your turn with the wax pen</h2></div>
 <div className="body"><p>On Day 5 of our Northern Vietnam journey, you’ll sit down with a Hmong family, try the wax pen yourself, and stay for lunch in their home.</p><a className="cta" href="/northern-vietnam">Discover Northern Vietnam</a></div></div>
 <figure className="art"><StoryPhoto src="/stories/hmong-batik/hmong-batik-slide-4-v2.jpg" alt="Rows of narrow pale lines run down a dark indigo textile. The invitation reads “Try it on Day 5 with a Hmong family, then stay for lunch.”"  /></figure></section>
<section className="credits" id="credits"><h2>Photo credits</h2><div><p><strong>Cover</strong> · Daderot, <a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license">CC0 (public domain)</a>, via <a href="https://commons.wikimedia.org/wiki/File:Skirt,_Hmong_Hoa,_Tuyen_Quang,_view_1,_1976,_three_sewn_panels_in_hemp,_major_part_in_batik,_embroidered_patterns_and_applique_-_Vietnamese_Women%27s_Museum_-_Hanoi,_Vietnam_-_DSC03745.JPG">Wikimedia Commons</a></p>
<p><strong>Slides 2 to 4</strong> · Daderot, <a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="license">CC0 (public domain)</a>, via Wikimedia Commons</p><p><strong>Original slide 1</strong> · Arian Zwegers, <a href="https://creativecommons.org/licenses/by/2.0/" rel="license">CC BY 2.0</a>, via <a href="https://commons.wikimedia.org/wiki/File:2007-12-09_Bac_Ha_market,_Flower_Hmong_girl.jpg">Wikimedia Commons</a> (cropped, text added)</p><StoryPhoto src="/stories/hmong-batik/hmong-batik-slide-1.jpg" alt="A girl in a pleated, patterned skirt and bright blue sleeves holds an umbrella. The cover reads “Months to make one skirt.”" label="View the original cover from Bac Ha market" /></div></section>
</article></main>
<footer className="wrap foot"><span>Cookie Paradise Travel Company LLC</span><a href="#top">Back to top</a></footer>
</div>;
}
