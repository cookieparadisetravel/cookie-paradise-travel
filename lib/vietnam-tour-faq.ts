export const vietnamTourFaqPath = "/vietnam-tour-faq";
export const vietnamTourFaqJsonPath = "/vietnam-tour-faq.json";

export const vietnamTourFaqs = [
  {
    question: "How large are your guided Vietnam tour groups?",
    answer: "Discover Southern Vietnam and Discover Northern Vietnam run with 4 to 8 travelers per departure. Both trips last eight days. Scheduled activities are guided in English.",
  },
  {
    question: "What will I see on Discover Southern Vietnam?",
    answer: "Start in Ho Chi Minh City, share a home-hosted lunch in the Mekong Delta, explore imperial Hue and spend time in lantern-lit Hoi An. The itinerary includes a flight from Ho Chi Minh City to Hue and ends near Da Nang.",
  },
  {
    question: "What will I see on Discover Northern Vietnam?",
    answer: "Start in Hanoi, visit tea country and villages in the northern mountains, walk the rice terraces of Mu Cang Chai and spend a night aboard a cruise in Lan Ha Bay. The trip ends with a transfer back to Hanoi's airport.",
  },
  {
    question: "How much walking should I expect?",
    answer: "Southern Vietnam includes city and heritage-site walking and getting on and off boats. Northern Vietnam has longer walks on uneven mountain trails, including a roughly 9 km trek with a steep uphill approach. Talk with Trung about the pace and terrain before choosing a trip.",
  },
  {
    question: "Are meals and international flights included?",
    answer: "Meal inclusions vary by trip and departure. The itineraries list the included meals by day, and the Southern summer departures offer an optional all-meals upgrade. International airfare is separate on both tours.",
  },
  {
    question: "Will you help me with my Vietnam e-visa?",
    answer: "Vietnam e-visa assistance is included on both guided tours. Talk with Trung before arranging your flights so you can confirm the trip dates and airport plans.",
  },
  {
    question: "Can I have a room to myself?",
    answer: "Ask Trung about a private room or cruise cabin before booking. The published tour prices are based on sharing, and private rooms have an additional charge and are subject to availability.",
  },
  {
    question: "Can I plan a private Vietnam tour on my own dates?",
    answer: "Yes. Trung can help plan a private trip around the places you want to see, your travel dates, your companions and your preferred pace.",
  },
  {
    question: "How do I talk through the options before booking?",
    answer: "Book a free 30-minute video call with Trung Le, the founder of Cookie Paradise Travel Company in Columbus, Indiana. You can compare both itineraries, ask about flights and room arrangements, and decide which trip fits you.",
  },
] as const;

export const vietnamTourFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  url: `https://cookieparadisetravel.com${vietnamTourFaqPath}`,
  mainEntity: vietnamTourFaqs.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};
