"""Render the Northern Vietnam itinerary using Natural Earth country outlines."""
import json
from pathlib import Path
from route_map_icons import SHIP_SYMBOL, ship_marker

ROOT = Path(__file__).resolve().parent.parent


def xy(lon, lat):
    return 60 + (lon - 103) * 205, 125 + (22.8 - lat) * 220


def point(lon, lat):
    return "%.1f %.1f" % xy(lon, lat)


stops = {
    "hanoi": (105.854, 21.028),
    "longcoc": (105.06047, 21.11842),
    "nghialo": (104.5136, 21.5961),
    "tule": (104.30013, 21.79017),
    "mcc": (104.0895, 21.8513),
    "port": (106.9866, 20.9311),
    "bay": (107.08, 20.75),
    "airport": (105.807, 21.218),
    "villages": (105.695, 20.766),
}
p = {key: point(*value) for key, value in stops.items()}
parts = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="950" viewBox="0 0 1000 950" role="img" aria-labelledby="title desc">
<title id="title">Discover Northern Vietnam: eight-day route</title>
<desc id="desc">A gold star marks the starting point in Hanoi on Days 1–2, with a return craft-village excursion on Day 2. Travel via Long Coc to Nghia Lo on Day 3, then via Tu Le and Khau Pha Pass to Mu Cang Chai on Day 4. Explore Mu Cang Chai on Day 5 and return to Hanoi on Day 6. Drive to Tuan Chau Port for an overnight Lan Ha Bay cruise on Day 7, visit Cat Ba Island on Day 8, then return through Tuan Chau to Hanoi's Noi Bai Airport.</desc>
<defs>
<clipPath id="map"><rect y="113" width="1000" height="732"/></clipPath>
<g id="plane"><path d="M0 -20 L5 -5 L24 4 L24 9 L5 4 L5 16 L11 21 L11 25 L0 21 L-11 25 L-11 21 L-5 16 L-5 4 L-24 9 L-24 4 L-5 -5Z"/></g>
''' + SHIP_SYMBOL + '''
<style>text{font-family:Arial,Helvetica,sans-serif;fill:#352719}.label{font-size:30px;font-weight:700;paint-order:stroke;stroke:#f9f6ef;stroke-width:6;stroke-linejoin:round}.sub{font-size:21px;fill:#604f3d;paint-order:stroke;stroke:#f9f6ef;stroke-width:4;stroke-linejoin:round}.country{font-size:22px;letter-spacing:5px;fill:#7a867d}.leader{fill:none;stroke:#706e5b;stroke-width:1.5;stroke-linecap:round}.road{fill:none;stroke:#a0442e;stroke-width:5.5;stroke-linecap:round;stroke-linejoin:round}.return{fill:none;stroke:#436b50;stroke-width:4;stroke-dasharray:9 7;stroke-linecap:round}.cruise{fill:none;stroke:#206879;stroke-width:5;stroke-dasharray:3 9;stroke-linecap:round}</style>
</defs>
<rect width="1000" height="950" rx="24" fill="#f9f6ef"/>
<text x="40" y="43" font-size="16" letter-spacing="2" font-weight="700">COOKIE PARADISE TRAVEL COMPANY</text>
<text x="40" y="85" font-size="34" font-weight="700">Discover Northern Vietnam</text>
<text x="960" y="80" text-anchor="end" font-size="21">8 days · 7 nights</text>
<g clip-path="url(#map)"><rect y="113" width="1000" height="732" fill="#c9e3e9"/>
''']
data = json.loads((ROOT / 'scripts/map-data/northern-vietnam.geojson').read_text())
for feature in data['features']:
    for polygon in feature['geometry']['coordinates']:
        path = ' '.join('M' + ' L'.join(point(*v) for v in ring) + 'Z' for ring in polygon)
        color = '#f9f6ef' if feature['properties']['name'] == 'Vietnam' else '#e3e6dc'
        parts.append(f'<path d="{path}" fill="{color}" stroke="#a4b2a7" stroke-width="1.4" fill-rule="evenodd"/>')

parts.append(f'''
<text x="765" y="175" class="country">CHINA</text>
<text x="110" y="680" class="country">LAOS</text>
<text x="430" y="205" class="country">VIETNAM</text>
<text x="785" y="800" font-size="22" font-style="italic" fill="#39717e">Gulf of Tonkin</text>
<!-- Geographic stops with schematic connections, not navigation tracks. -->
<path d="M{p['hanoi']} Q560 465 {p['longcoc']} L{p['nghialo']} L{p['tule']} L{p['mcc']}" class="road"/>
<path d="M{p['mcc']} C260 435 410 450 465 451 Q558 450 {p['hanoi']}" class="return"/>
<path d="M{p['hanoi']} Q605 543 {p['villages']} Q655 567 {p['hanoi']}" class="road"/>
<path d="M{p['hanoi']} Q755 506 {p['port']}" class="road"/>
<path d="M{p['port']} Q780 451 {p['airport']}" class="return"/>
<path d="M{p['port']} C948 547 953 583 {p['bay']} Q848 571 {p['port']}" class="cruise"/>
{ship_marker(907, 559)}
<!-- Destination labels and day references. -->
<path d="M{p['mcc']} L245 283 L76 283" class="leader"/>
<text x="76" y="237" class="label">Mu Cang Chai</text>
<text x="76" y="266" class="sub">Days 4–5 · Rice terraces</text>
<path d="M{p['tule']} L366 317 L410 317" class="leader"/>
<text x="426" y="290" class="label">Tu Le</text>
<text x="426" y="319" class="sub">Day 4 · Khau Pha Pass</text>
<path d="M{p['nghialo']} L293 400 L72 400" class="leader"/>
<text x="72" y="436" class="label">Nghia Lo</text>
<text x="72" y="465" class="sub">Day 3 · Valley stay</text>
<path d="M{p['longcoc']} L453 539 L305 539" class="leader"/>
<text x="305" y="575" class="label">Long Coc</text>
<text x="305" y="604" class="sub">Day 3 · Tea hills</text>
<text x="402" y="414" class="sub">Return to Hanoi · Day 6</text>
<path d="M{p['airport']} L658 370 L687 370" class="leader"/>
<text x="703" y="355" class="label">Noi Bai Airport</text>
<text x="703" y="384" class="sub">Arrive Day 1 · Depart Day 8</text>
<path d="M{p['port']} L912 458 L735 458" class="leader"/>
<text x="735" y="430" class="label">Tuan Chau Port</text>
<path d="M{p['hanoi']} L698 598 L700 626" class="leader"/>
<text x="700" y="656" class="label">Hanoi</text>
<text x="700" y="685" class="sub">Start · Days 1–2 &amp; 6</text>
<path d="M{p['villages']} L582 669 L305 669" class="leader"/>
<text x="305" y="706" class="label">Craft villages</text>
<text x="305" y="735" class="sub">Day 2 · Return excursion</text>
<path d="M{p['bay']} L950 639 L950 710" class="leader"/>
<text x="660" y="743" class="label">Lan Ha Bay &amp; Cat Ba</text>
<text x="660" y="772" class="sub">Days 7–8 · Overnight cruise</text>
''')
for key in ['longcoc', 'nghialo', 'tule', 'mcc', 'port', 'villages']:
    x, y = xy(*stops[key])
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="7" fill="#352719" stroke="#f9f6ef" stroke-width="2.5"/>')
x, y = xy(*stops['hanoi'])
parts.append(f'''<g id="start-marker" transform="translate({x:.1f} {y:.1f})">
<title>Hanoi · Starting point</title>
<circle r="23" fill="#f9f6ef"/>
<path d="M0 -20 L5.9 -8.1 L19 -6.2 L9.5 3.1 L11.8 16.2 L0 10 L-11.8 16.2 L-9.5 3.1 L-19 -6.2 L-5.9 -8.1Z" fill="#f7b658" stroke="#352719" stroke-width="2.5" stroke-linejoin="round"/>
</g>''')
x, y = xy(*stops['airport'])
parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="12" fill="#f9f6ef" stroke="#352719" stroke-width="2.5"/><g transform="translate({x:.1f} {y-1:.1f}) scale(.32)" fill="#352719"><use href="#plane"/></g>')
x, y = xy(*stops['bay'])
parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="8" fill="#206879" stroke="#f9f6ef" stroke-width="2.5"/>')
parts.append('''</g>
<path d="M40 878 H90" class="road"/><text x="105" y="885" font-size="21">Road / excursion</text>
<path d="M325 878 H375" class="return"/><text x="390" y="885" font-size="21">Return drive</text>
<path d="M575 878 H625" class="cruise"/><text x="640" y="885" font-size="21">Cruise</text>
<circle cx="790" cy="878" r="7" fill="#352719"/><text x="808" y="885" font-size="21">Destination</text>
<text x="40" y="924" font-size="15" fill="#6d7166">Routes illustrative. Map data: Natural Earth (public domain).</text>
<text x="960" y="924" text-anchor="end" font-size="16">cookieparadisetravel.com</text>
</svg>''')
output = ROOT / 'public/travel/northern-vietnam-route.svg'
output.write_text(''.join(parts))
print(output)
