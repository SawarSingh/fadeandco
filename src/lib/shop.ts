// Fade & Co. is a fictional shop used for a concept build.

export type DayHours = { open: number; close: number } | null;

const h = (hour: number, minute = 0) => hour * 60 + minute;

export const shop = {
  name: "Fade & Co.",
  legalName: "Fade & Co. Barbers",
  tagline: "Sharp cuts. On time, every time.",
  description:
    "An independent neighbourhood barbershop for fades, scissor cuts, beard work and hot towel shaves. Book online in under a minute.",
  address: {
    street: "112 Larkin Street",
    city: "Brooklyn",
    region: "NY",
    postalCode: "11211",
    country: "US",
  },
  phone: "+1 (555) 014-2290",
  email: "hello@fadeandco.example",
  timeZone: "America/New_York",
  currency: "USD",
  locale: "en-US",
  // Index 0 = Sunday. null = closed.
  hours: [
    { open: h(10), close: h(16) },
    null,
    { open: h(9), close: h(19) },
    { open: h(9), close: h(19) },
    { open: h(9), close: h(20) },
    { open: h(9), close: h(20) },
    { open: h(8), close: h(17) },
  ] as DayHours[],
  slotMinutes: 15,
  leadMinutes: 60,
  bookingWindowDays: 21,
  cancelCutoffMinutes: 120,
} as const;

export const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Public demo deployments set DEMO_MODE=1 to show that bookings aren't real. */
export function isDemo() {
  return process.env.DEMO_MODE === "1";
}

export function siteUrl() {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}
