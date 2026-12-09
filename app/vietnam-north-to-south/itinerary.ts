const titleLead = "Vietnam In-depth";
const titleRoute = "North to South";

export const trip = {
  title: `${titleLead}: ${titleRoute}`,
  titleLead,
  titleRoute,
  path: "/vietnam-north-to-south",
  year: 2027,
  maxGuests: 8,
  sharedRoomPrice: 6767.50,
  singleSupplement: 987,
} as const;

export const days = [
  {
    place: "Hanoi",
    title: "Arrive in the capital",
    description: "Meet your guide at the airport and settle in. If your arrival timing allows, spend the evening around Phung Hung Street and the Old Quarter, try Hanoi’s turmeric fish, then take in the city from a rooftop.",
    meals: "Dinner",
    overnight: "Hanoi",
  },
  {
    place: "Hanoi",
    title: "From Long Bien Bridge to Hoa Lo Prison",
    description: "Ride through Hanoi’s backstreets by vintage jeep, passing the John McCain memorial and a B-52 wreck site. Visit Long Bien Bridge, then explore the Temple of Literature and Hoa Lo Prison Museum with your guide.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Hanoi",
  },
  {
    place: "Lan Ha Bay",
    title: "Spend a night among the limestone islands",
    description: "Board your cruise at Tuan Chau and sail into Lan Ha Bay. Visit the Dark and Bright Cave area by kayak or locally rowed bamboo boat, conditions permitting, then have dinner on board.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "On board in Lan Ha Bay",
  },
  {
    place: "Cat Ba Island → Hanoi",
    title: "A cave visit and an afternoon back in Hanoi",
    description: "Begin with time on deck or optional tai chi. Visit Trung Trang Cave on Cat Ba Island, have brunch aboard, then return to Hanoi for a free afternoon and dinner.",
    meals: "Light breakfast, brunch, and dinner",
    overnight: "Hanoi",
  },
  {
    place: "Hanoi → Dong Hoi → Phong Nha",
    title: "Fly to central Vietnam and meet a farming family",
    description: "Take an early flight to Dong Hoi and transfer to Phong Nha. In Bong Lai Valley, visit a family-run farm, share homemade cakes and tea, and walk through the village.",
    meals: "Lunch and dinner",
    overnight: "Phong Nha",
  },
  {
    place: "Phong Nha",
    title: "Paradise Cave and a wartime command post",
    description: "Follow the boardwalk through Paradise Cave’s limestone chambers. In the afternoon, visit Commander Cave on Road 20, where wartime exhibits explain how supplies moved along the Ho Chi Minh Trail.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Phong Nha",
  },
  {
    place: "Quang Tri DMZ → Hue",
    title: "Cross the former divide at the 17th Parallel",
    description: "Visit the Vinh Moc tunnels, where villagers sheltered underground, and cross Hien Luong Bridge over the Ben Hai River. Stop at Doc Mieu Firebase, explore Quang Tri Citadel, and visit La Vang Cathedral before continuing to Hue.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Hue",
  },
  {
    place: "Hue → Hoi An",
    title: "Meet the people preserving Hue’s royal history",
    description: "Visit An Dinh Palace and a private family temple, then take a cyclo to a traditional royal house with a collection of imperial objects. After a Hue-style lunch, cross the Hai Van Pass to Hoi An.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Hoi An",
  },
  {
    place: "Ky Anh tunnels & Hoi An",
    title: "Listen to a village’s wartime story",
    description: "Meet a local resident at the Ky Anh tunnels, try traditional sedge-mat weaving, and share a home-hosted lunch. Back in Hoi An, walk the old trading town, including the Japanese Bridge and a Chinese assembly hall.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Hoi An",
  },
  {
    place: "Hoi An",
    title: "A day to explore at your own pace",
    description: "Browse the old town, take a café break, or spend time at An Bang Beach. An optional herbal-garden experience is available separately, subject to confirmation.",
    meals: "Breakfast",
    overnight: "Hoi An",
  },
  {
    place: "Da Nang → Ho Chi Minh City",
    title: "Walk through Ho Chi Minh City’s history",
    description: "Fly from Da Nang to Ho Chi Minh City. Walk past the Opera House and Central Post Office, visit the Reunification Palace and its former war rooms, and stop at Ben Thanh Market. End the day with dinner on a river cruise.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Ho Chi Minh City",
  },
  {
    place: "Mekong Delta",
    title: "Share lunch with a family in the delta",
    description: "Visit the Tan My floating community, take a sampan ride, and explore local farms and orchards. Try beeswax candle-making, share a family-hosted lunch, and learn how a local household makes rice wine.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Ho Chi Minh City",
  },
  {
    place: "Cu Chi & Ho Chi Minh City",
    title: "Hear how communities lived around the Cu Chi tunnels",
    description: "Visit the Cu Chi tunnels with a guide, with the option to stay above ground. Return to the city for a free afternoon and a Vietnamese farewell dinner.",
    meals: "Breakfast, lunch, and dinner",
    overnight: "Ho Chi Minh City",
  },
  {
    place: "Ho Chi Minh City",
    title: "Depart from Ho Chi Minh City",
    description: "Have breakfast at the hotel before your scheduled transfer to Tan Son Nhat International Airport.",
    meals: "Breakfast",
  },
] as const;
