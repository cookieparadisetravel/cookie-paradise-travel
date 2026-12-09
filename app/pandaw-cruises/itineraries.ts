type Day = readonly [place: string, activity: string];

const classicMekong = [
  ["Embark in Ho Chi Minh City", "Board the ship in Saigon and sail toward the delta. Spend the first night on the Vam Co River."],
  ["Ben Tre", "Follow the Cho Gao Canal, then explore the mangroves and orchards by sampan and visit a craft village."],
  ["Chau Doc and the Cambodian border", "Explore the Vietnamese river town before crossing into Cambodia by ship."],
  ["Phnom Penh", "Go ashore for a guided introduction to Cambodia’s capital and its history."],
  ["Life along the Tonle Sap River", "Visit rural communities around Kampong Tralach and see how people live and work along the river."],
  ["Oudong and Pak Russei", "Visit Oudong, Cambodia’s former royal capital, and see silk weaving at Pak Russei."],
  ["Peam Chi Korng", "Meet potters in a Mekong village where traditional ceramics are still made."],
  ["Siem Reap", "Leave the ship and continue to Siem Reap by coach."],
] as const satisfies readonly Day[];

export const itineraries: Record<string, { label: string; days: readonly Day[] }> = {
  "classic-mekong": { label: "Sample upstream itinerary", days: classicMekong },
  "deeper-mekong": {
    label: "Sample upstream itinerary",
    days: [
      ...classicMekong.slice(0, 4),
      ["Peam Chi Korng", "Stop at a Cambodian pottery village as the ship continues up the Mekong."],
      ["Koh Trong", "Visit this river island near Kratie and take part in the itinerary’s tree-planting visit."],
      ["Kratie", "Explore the area known for its Irrawaddy river dolphins."],
      ["Kampong Tralach", "Travel along the Tonle Sap River and visit a riverside community."],
      ["Kampong Chhnang", "Explore the Tonle Sap floodplains and continue toward the lake."],
      ["Tonle Sap Lake", "Visit a floating village and cross the lake toward Siem Reap."],
      ["Siem Reap", "Disembark and transfer into town."],
    ],
  },
  "saigon-phnom-penh": {
    label: "Sample upstream itinerary",
    days: [
      ["Ho Chi Minh City and Ben Tre", "Meet in Saigon, then board in the Mekong Delta. Explore Ben Tre’s canals and orchards by sampan."],
      ["Long Thuan", "Visit a Taoist temple, ride through the riverside village, and see a traditional lion dance."],
      ["Cross into Cambodia", "Spend the day sailing as the ship crosses the border and continues toward Phnom Penh."],
      ["Phnom Penh", "Disembark after breakfast and border formalities."],
    ],
  },
  "full-mekong": {
    label: "Sample 18-night journey, from Vietnam toward Thailand",
    days: [
      ...classicMekong.slice(0, 7),
      ["Siem Reap", "End the Lower Mekong sailing. A connecting flight and hotel night link the two cruises, with arrangements based on the selected sailing."],
      ["Vientiane to Pak Lay", "Board for the Upper Mekong portion in Laos and sail toward Pak Lay."],
      ["Pha Laeb", "Continue upstream and visit a Lao riverside village."],
      ["Ban Pak Bor and Xayaburi Dam", "See riverside life and pass through the navigation locks at Xayaburi."],
      ["Kuang Si and Luang Prabang", "Visit the Kuang Si waterfalls before reaching Luang Prabang."],
      ["Luang Prabang", "Spend the day exploring the city and its cultural sights."],
      ["Luang Prabang", "Stay a second full day to discover more of the former royal capital."],
      ["Pak Ou Caves", "Leave Luang Prabang and visit the caves above the Mekong."],
      ["Ban Ton", "Go ashore at Ban Ton and join the scheduled riverside barbecue."],
      ["Pak Beng", "Visit the elephant sanctuary area before continuing upriver."],
      ["Cross into Thailand", "Sail toward the riverside town of Chiang Khong."],
      ["Chiang Khong", "Disembark in Thailand for your onward transfer."],
    ],
  },
  "land-river": {
    label: "Sample itinerary from Ho Chi Minh City to Siem Reap",
    days: [
      ["Arrive in Ho Chi Minh City", "Transfer to your hotel and take the evening at your own pace."],
      ["Cu Chi and Ho Chi Minh City", "Explore the Cu Chi tunnels, then return to the city for historic sites and Ben Thanh Market."],
      ...classicMekong.slice(0, 7),
      ["Siem Reap and Angkor Wat", "Leave the ship, transfer to Siem Reap, and visit Angkor Wat."],
      ["The Angkor temples", "Continue exploring the temple complex and see the Phare circus in the evening."],
      ["Depart Siem Reap", "Check out after breakfast and transfer to the airport."],
    ],
  },
};
