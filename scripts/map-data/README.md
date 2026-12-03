# Vietnam route maps

Country geometry is a subset of Natural Earth's public-domain 1:50m Admin 0 countries dataset:
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson

Retrieved November 24, 2026. Includes Vietnam, Cambodia, Laos and Thailand.

`python scripts/build-southern-route-map.py` regenerates the SVG and shareable PNG from this geometry and the curated itinerary labels. Road and flight connections are illustrative, not navigation or flight tracks. The Mekong Delta marker represents the excursion region rather than an overnight stop.

`northern-vietnam.geojson` uses the same Natural Earth dataset, retrieved December 3, 2026. Vietnam, Laos and China outlines are clipped to 102.5–108.5° E, 19.5–23.5° N. `python scripts/build-northern-route-map.py` regenerates the Northern itinerary SVG. Road, return-drive and cruise lines are schematic, not navigation tracks; cruise and village markers represent the visited areas.

Northern stop coordinates were checked against these geographic references:
- https://mapcarta.com/39334264 (Long Coc)
- https://mapcarta.com/16157000 (Nghia Lo)
- https://mapcarta.com/15472606 (Tu Le)
- https://www.fallingrain.us/world/VM/70/Mu_Cang_Chai.html (Mu Cang Chai)
- https://mapcarta.com/Tuan_Chau_Island (Tuan Chau)

Day labels and route order follow the detailed Northern Vietnam itinerary. Hanoi and the airport have separate markers; the Day 8 road transfer ends at Noi Bai Airport.
