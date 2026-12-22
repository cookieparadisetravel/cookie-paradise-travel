export const pandawPath = "/pandaw-river-cruises";
export const pandawAwardsPath = `${pandawPath}/awards`;
export const pandawRequestAction = "pandaw_request";

export const categories = [
  "Shorter expeditions", "Longer expeditions", "Combination cruises", "Land & river tours",
] as const;

type Cruise = {
  id: string;
  title: string;
  category: typeof categories[number];
  nights: readonly number[];
  route: string;
  ships: readonly string[];
  waterways: string;
  fare: number;
  description: string;
  photoAlt: string;
  photoFile?: string;
  photoAspectRatio?: number;
  photoPosition?: string;
  photoWidths?: readonly number[];
  highlights: readonly string[];
  mapCaption: string;
};

export const cruises: readonly Cruise[] = [
  {
    id: "classic-mekong",
    photoAlt: "The RV Bassac Pandaw reflected in the Mekong",
    title: "Classic Mekong",
    category: "Longer expeditions",
    nights: [7],
    route: "Ho Chi Minh City (Saigon) ↔ Siem Reap",
    ships: ["RV Bassac Pandaw", "RV Indochina Pandaw", "RV Mekong Pandaw"],
    waterways: "Mekong & Tonle Sap",
    fare: 3879.45,
    description: "Follow the Mekong from southern Vietnam into Cambodia. Spend a week on the river, with village visits in the delta and time ashore in Phnom Penh.",
    highlights: ["Take a sampan into the waterways around Ben Tre.", "Visit Chau Doc and get to know Phnom Penh with a local guide.", "Explore rural Cambodia before the transfer to Siem Reap."],
    mapCaption: "Sample upstream route from Ho Chi Minh City to Siem Reap.",
  },
  {
    id: "deeper-mekong",
    photoAlt: "A traveler in a small boat on a tree-lined waterway",
    photoWidths: [480, 768],
    title: "Deeper and Further on the Mekong River",
    category: "Longer expeditions",
    nights: [10],
    route: "Ho Chi Minh City (Saigon) ↔ Siem Reap",
    ships: ["RV Mekong Pandaw"],
    waterways: "Mekong, Tonle Sap River & lake",
    fare: 5488.65,
    description: "Take three extra nights to go beyond the classic route. This sailing gives you more time in the Mekong Delta and on Cambodia’s Tonle Sap waterways.",
    highlights: ["Cruise out of Ho Chi Minh City and explore Ben Tre by sampan.", "Travel through riverside villages near Kampong Tralach.", "Visit Tonle Sap’s floating communities when the river conditions allow."],
    mapCaption: "Sample route through the Mekong Delta and Tonle Sap to Siem Reap.",
  },
  {
    id: "saigon-phnom-penh",
    photoAlt: "The RV Tonle Pandaw sailing on the Mekong",
    title: "Saigon to Phnom Penh",
    category: "Shorter expeditions",
    nights: [3],
    route: "Ho Chi Minh City (Saigon) → Phnom Penh",
    ships: ["RV Tonle Pandaw"],
    waterways: "Mekong River",
    fare: 1234,
    description: "A three-night upstream cruise that fits between longer stays in Vietnam and Cambodia. Unpack once and let the river take you from one city to the other.",
    highlights: ["Travel by sampan through mangroves near Ben Tre.", "See daily life in a Vietnamese riverside village.", "Cross into Cambodia by river before disembarking in Phnom Penh."],
    mapCaption: "Sample upstream route between Ho Chi Minh City and Phnom Penh.",
  },
  {
    id: "full-mekong",
    photoAlt: "A row of stone guardian statues at Angkor in Cambodia",
    photoFile: "full-mekong-angkor-guardians",
    photoAspectRatio: 4 / 3,
    photoPosition: "left 15%",
    title: "The Full Mekong, Four Country Combo Cruise",
    category: "Combination cruises",
    nights: [18, 21],
    route: "Vietnam, Cambodia, Laos & Thailand",
    ships: ["RV Bassac Pandaw", "RV Champa Pandaw", "RV Laos Pandaw", "RV Mekong Pandaw", "RV Sabaidee Pandaw"],
    waterways: "Lower & Upper Mekong",
    fare: 10282,
    description: "Pair a Lower Mekong cruise with an Upper Mekong voyage. The journey follows the river from Vietnam’s delta through Cambodia and on to Laos and Thailand.",
    highlights: ["Explore riverside communities in Vietnam and Cambodia.", "See the Upper Mekong, with stops such as Luang Prabang and the Golden Triangle depending on departure.", "The connecting flight and an overnight hotel between sailings are included on Pandaw’s published itinerary."],
    mapCaption: "Illustrative four-country route. Stops and direction vary by sailing.",
  },
  {
    id: "land-river",
    photoAlt: "Two Buddhist monks in saffron robes in a stone doorway at Angkor",
    photoFile: "land-river-angkor-monks",
    photoPosition: "center top",
    title: "Classic Vietnam & Cambodia Tour",
    category: "Land & river tours",
    nights: [11],
    route: "Ho Chi Minh City (Saigon) ↔ Siem Reap",
    ships: ["RV Bassac Pandaw", "RV Mekong Pandaw"],
    waterways: "Mekong & Tonle Sap",
    fare: 5354.5,
    description: "Combine the seven-night Classic Mekong cruise with guided time on land at both ends. This option adds the Cu Chi tunnels and the temples of Angkor to the river journey.",
    highlights: ["Tour Ho Chi Minh City and visit the Cu Chi tunnels.", "Spend seven nights aboard Pandaw between Vietnam and Cambodia.", "Explore the Angkor temples and spend time in Siem Reap."],
    mapCaption: "Sample upstream route, with land touring in Ho Chi Minh City and Siem Reap.",
  },
];

export const cruiseDuration = (cruise: Cruise) => `${cruise.nights.join(" or ")} nights`;
