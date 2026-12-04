import { getBookingForCustomer } from "@/lib/bookings";
import { shop } from "@/lib/shop";

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (date: string, minutes: number) =>
  `${date.replaceAll("-", "")}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;

export async function GET(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const booking = getBookingForCustomer(ref, token);
  if (!booking || booking.status === "cancelled") return new Response("Not found", { status: 404 });

  const a = shop.address;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Fade & Co.//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${booking.ref}@fadeandco`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;TZID=${shop.timeZone}:${stamp(booking.date, booking.start_min)}`,
    `DTEND;TZID=${shop.timeZone}:${stamp(booking.date, booking.end_min)}`,
    `SUMMARY:${booking.service_name} at ${shop.name}`,
    `DESCRIPTION:With ${booking.barber_name}. Ref ${booking.ref}.`,
    `LOCATION:${a.street}\\, ${a.city}\\, ${a.region} ${a.postalCode}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="fadeandco-${booking.ref}.ics"`,
    },
  });
}
