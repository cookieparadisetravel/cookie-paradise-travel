import { decemberSharedRoomUsd, formatUsd, summerSharedRoomUsd, vietnamDepartures } from "./trip-availability.ts";
import { allMealsUpgradeCents } from "./trip-pricing.ts";

export const tripPages = {
  southern: { title: "Discover Southern Vietnam", path: "/southern-vietnam", days: 8 },
  northern: { title: "Discover Northern Vietnam", path: "/northern-vietnam", days: 8 },
  inDepth: { title: "Vietnam In-Depth", path: "/vietnam-north-to-south", days: 14 },
} as const;

export type TripKey = keyof typeof tripPages;
export const departureYears = [2027, 2028] as const;
export type DepartureYear = typeof departureYears[number];
export type DepartureDate = { departure: string; endDate: string; dateRange: string; inquiryPriceUsd?: number };

// Per traveler sharing a room. Publishing these rates does not open checkout.
export const sharedRoom2028 = {
  southern: 3025,
  southernDecember: 3150,
  northern: 3075,
} as const;
export const southernMealUpgradeUsd = allMealsUpgradeCents / 100;

export const southernSharedRoomPrices = [
  ["Summer 2027", formatUsd(summerSharedRoomUsd)],
  ["December 27, 2027", formatUsd(decemberSharedRoomUsd)],
  ["February–August 2028", formatUsd(sharedRoom2028.southern)],
  ["December 27, 2028", formatUsd(sharedRoom2028.southernDecember)],
] as const;

const month = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" });

// Dates are the first and last days in Vietnam, independent of the viewer's time zone.
function dates(trip: TripKey, starts: string[], inquiryPriceUsd?: number): DepartureDate[] {
  return starts.map(departure => {
    const start = new Date(departure + "T00:00:00Z");
    const last = new Date(start);
    last.setUTCDate(start.getUTCDate() + tripPages[trip].days - 1);
    const firstYear = start.getUTCFullYear() === last.getUTCFullYear() ? "" : ", " + start.getUTCFullYear();
    const lastMonth = start.getUTCMonth() === last.getUTCMonth() ? "" : month.format(last) + " ";
    const dateRange = `${month.format(start)} ${start.getUTCDate()}${firstYear}–${lastMonth}${last.getUTCDate()}, ${last.getUTCFullYear()}`;
    return { departure, endDate: last.toISOString().slice(0, 10), dateRange, inquiryPriceUsd };
  });
}

// Only the 2027 Southern dates use the booking and invoice catalog.
export const tripCalendar: Record<TripKey, Record<DepartureYear, readonly DepartureDate[]>> = {
  southern: {
    2027: vietnamDepartures,
    2028: [
      ...dates("southern", [
        "2028-02-22", "2028-03-14", "2028-04-11", "2028-06-06", "2028-06-20",
        "2028-07-11", "2028-07-25", "2028-08-08", "2028-08-22",
      ], sharedRoom2028.southern),
      ...dates("southern", ["2028-12-27"], sharedRoom2028.southernDecember),
    ],
  },
  northern: {
    2027: dates("northern", ["2027-09-15"]),
    2028: dates("northern", ["2028-09-20", "2028-10-04"], sharedRoom2028.northern),
  },
  inDepth: {
    2027: dates("inDepth", ["2027-05-01", "2027-06-12", "2027-07-10", "2027-08-07"]),
    2028: dates("inDepth", ["2028-04-08", "2028-05-06", "2028-06-03", "2028-07-08", "2028-08-05"]),
  },
};

export function tripInquiry(trip: TripKey, date?: DepartureDate, referral?: string) {
  const { title, path } = tripPages[trip];
  const subject = date ? `${title} — ${date.dateRange}` : title;
  const body = [
    "Hi Trung,", "", `I’m interested in ${title}. ` + (date?.inquiryPriceUsd !== undefined
      ? "Could you let me know about availability and the next steps?"
      : "Could you send me pricing and availability?"),
    "", `Preferred departure: ${date?.dateRange ?? ""}`, "Number of travelers:",
    "Room preference (shared or private):", "My questions:", "",
    ...(referral ? [`Referred by: ${referral}`, ""] : []),
    `Trip page: https://cookieparadisetravel.com${path}`,
  ].join("\r\n");
  return `mailto:trung@cookieparadise.co?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
