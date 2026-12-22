"""Build the 14-day route map over public-domain Natural Earth country outlines."""

import json
import math
from html import escape
from pathlib import Path

from route_map_icons import ship_marker, SHIP_SYMBOL

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "scripts/map-data"


def project(lon, lat):
    return 82 + (lon - 102) * 85, 124 + (23.5 - lat) * 82


def point(lon, lat):
    return "%.1f %.1f" % project(lon, lat)


stops = {
    "hanoi": (105.854, 21.028),
    "port": (106.9866, 20.9311),
    "bay": (107.08, 20.75),
    "dong_hoi": (106.5906, 17.515),
    "phong_nha": (106.309, 17.603),
    "dmz": (107.111, 17.073),
    "hue": (107.59, 16.463),
    "da_nang": (108.1994, 16.0439),
    "hoi_an": (108.328, 15.88),
    "ho_chi_minh_city": (106.70, 10.776),
    "cu_chi": (106.4594, 11.1461),
    "mekong": (106.15, 10.15),
}
p = {name: point(*coordinates) for name, coordinates in stops.items()}


def flight(start, end, control_x, control_y):
    """Draw a schematic flight arc, with an aircraft aligned to the direction of travel."""
    x0, y0 = project(*stops[start])
    x1, y1 = project(*stops[end])
    mid_x = (x0 + 2 * control_x + x1) / 4
    mid_y = (y0 + 2 * control_y + y1) / 4
    angle = math.degrees(math.atan2(x1 - x0, y0 - y1))
    return (f'<path d="M{p[start]} Q{control_x} {control_y} {p[end]}" class="flight"/>'
            f'<g transform="translate({mid_x:.1f} {mid_y:.1f})">'
            '<circle r="17" fill="#f9f6ef"/>'
            f'<use href="#plane" transform="rotate({angle:.1f})" fill="#684780"/></g>')


def label(stop, title, subtitle, x, y, leader):
    return (f'<path d="M{p[stop]} {leader}" class="leader"/>'
            f'<text x="{x}" y="{y}" class="label">{escape(title)}</text>'
            f'<text x="{x}" y="{y + 27}" class="sub">{escape(subtitle)}</text>')


parts = ['''<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1450" viewBox="0 0 1000 1450" role="img" aria-labelledby="title desc">
<title id="title">Vietnam In-depth: North to South route map</title>
<desc id="desc">Start in Hanoi and travel by road to Tuan Chau Port for an overnight cruise on Lan Ha Bay and a visit to Cat Ba Island. Return to Hanoi and fly to Dong Hoi. Continue by road through Phong Nha, the former DMZ, Hue and Hoi An. Transfer to Da Nang Airport and fly to Ho Chi Minh City, the final stop and base for return excursions to the Mekong Delta and Cu Chi tunnels. Route lines are schematic.</desc>
<defs>
<clipPath id="map-frame"><rect y="118" width="1000" height="1227"/></clipPath>
<path id="plane" d="M0-15L3-4L13 2V5L3 2V9L7 13V15L0 12L-7 15V13L-3 9V2L-13 5V2L-3-4Z"/>
''' + SHIP_SYMBOL + '''
<style>
text{font-family:Arial,Helvetica,sans-serif;fill:#352719}
.label,.sub{paint-order:stroke;stroke:#f9f6ef;stroke-linejoin:round}
.label{font-size:31px;font-weight:700;stroke-width:6}
.sub{font-size:22px;fill:#604f3d;stroke-width:4}
.country{font-size:21px;letter-spacing:4px;fill:#667469}
.leader{fill:none;stroke:#6f7263;stroke-width:1.6;stroke-linecap:round}
.road,.flight,.cruise,.excursion{fill:none;stroke-linecap:round;stroke-linejoin:round}
.road{stroke:#a0442e;stroke-width:5.5}
.flight{stroke:#684780;stroke-width:4.6;stroke-dasharray:11 10}
.cruise{stroke:#206879;stroke-width:5;stroke-dasharray:3 9}
.excursion{stroke:#436b50;stroke-width:4.6;stroke-dasharray:8 7}
</style>
</defs>
<rect width="1000" height="1450" rx="24" fill="#f9f6ef"/>
<text x="42" y="42" font-size="17" letter-spacing="2" font-weight="700">COOKIE PARADISE TRAVEL COMPANY</text>
<text x="42" y="86" font-size="34" font-weight="700">Vietnam In-depth: North to South</text>
<text x="958" y="84" text-anchor="end" font-size="21">14 days · 13 nights</text>
<g clip-path="url(#map-frame)">
<rect y="118" width="1000" height="1227" fill="#c9e3e9"/>
''']

countries = json.loads((DATA / "southeast-asia.geojson").read_text())["features"]
countries.append(json.loads((DATA / "china-south-coast.geojson").read_text()))
for country in countries:
    geometry = country["geometry"]
    polygons = geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]
    fill = "#f9f6ef" if country["properties"]["name"] == "Vietnam" else "#e3e6dc"
    for polygon in polygons:
        path = " ".join("M" + " L".join(point(*vertex) for vertex in ring) + "Z" for ring in polygon)
        parts.append(f'<path d="{path}" fill="{fill}" stroke="#a4b2a7" stroke-width="1.4" fill-rule="evenodd"/>')

parts.append(f'''
<text x="476" y="161" class="country">CHINA</text>
<text x="248" y="505" class="country">LAOS</text>
<text x="85" y="768" class="country">THAILAND</text>
<text x="154" y="983" class="country">CAMBODIA</text>
<path d="M{p['hanoi']} Q455 320 {p['port']}" class="road"/>
<path d="M{p['port']} C555 329 574 369 {p['bay']} Q507 367 {p['port']}" class="cruise"/>
<path d="M{p['dong_hoi']} L{p['phong_nha']} Q453 634 {p['dmz']} Q523 683 {p['hue']} L{point(107.99, 16.21)} L{p['da_nang']} L{p['hoi_an']}" class="road"/>
<path d="M{p['ho_chi_minh_city']} Q479 1135 {p['cu_chi']} Q439 1168 {p['ho_chi_minh_city']}" class="excursion"/>
<path d="M{p['ho_chi_minh_city']} Q478 1200 {p['mekong']} Q429 1170 {p['ho_chi_minh_city']}" class="excursion"/>
{flight('hanoi', 'dong_hoi', 661, 412)}
{flight('da_nang', 'ho_chi_minh_city', 935, 1012)}
{ship_marker(540, 354)}
''')

parts.extend([
    label("hanoi", "Hanoi", "Start · Days 1–2 & 4", 63, 305, "L323 342 H63"),
    label("bay", "Lan Ha Bay & Cat Ba", "Days 3–4 · Via Tuan Chau Port", 649, 290, "L624 317 H649"),
    label("phong_nha", "Phong Nha", "Days 5–6 · Cave visits", 66, 573, "L359 610 H66"),
    label("dong_hoi", "Dong Hoi", "Day 5 · Flight from Hanoi", 658, 579, "L605 595 H658"),
    label("dmz", "Former DMZ", "Day 7 · Vinh Moc & Hien Luong", 66, 657, "L415 696 H66"),
    label("hue", "Hue", "Days 7–8 · Imperial heritage", 679, 671, "L641 686 H679"),
    label("da_nang", "Da Nang Airport", "Day 11 · Domestic flight", 671, 760, "L640 739 H661"),
    label("hoi_an", "Hoi An", "Days 8–10 · Old town & Ky Anh", 271, 817, "L540 785 H271"),
    label("cu_chi", "Cu Chi tunnels", "Day 13 · Return excursion", 62, 1097, "L343 1134 H62"),
    label("ho_chi_minh_city", "Ho Chi Minh City", "Days 11–14 · Trip ends", 593, 1159, "L573 1175 H593"),
    label("mekong", "Mekong Delta", "Day 12 · Return excursion", 64, 1255, "L346 1227 H64"),
])

for stop, coordinates in stops.items():
    if stop != "hanoi":
        x, y = project(*coordinates)
        fill = "#206879" if stop == "bay" else "#352719"
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="7" fill="{fill}" stroke="#f9f6ef" stroke-width="2.5"/>')

x, y = project(*stops["hanoi"])
parts.append(f'''<g id="start-marker" transform="translate({x:.1f} {y:.1f})">
<circle r="21" fill="#f9f6ef"/>
<path d="M0-18L5-7L17-6L8 3L11 14L0 9L-11 14L-8 3L-17-6L-5-7Z" fill="#f7b658" stroke="#352719" stroke-width="2.5" stroke-linejoin="round"/>
</g>
</g>
<path d="M44 1380H91" class="road"/><text x="105" y="1387" font-size="22">Road</text>
<path d="M267 1380H316" class="flight"/><text x="330" y="1387" font-size="22">Domestic flight</text>
<path d="M545 1380H594" class="cruise"/><text x="608" y="1387" font-size="22">Cruise</text>
<path d="M754 1380H803" class="excursion"/><text x="817" y="1387" font-size="22">Day trip</text>
<text x="44" y="1425" font-size="16" fill="#6d7166">Routes illustrative. Map data: Natural Earth (public domain).</text>
<text x="957" y="1425" font-size="16" text-anchor="end">cookieparadisetravel.com</text>
</svg>''')

(ROOT / "public/travel/vietnam-north-to-south-route.svg").write_text("".join(parts), encoding="utf-8")
