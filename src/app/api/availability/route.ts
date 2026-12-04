import { NextResponse } from "next/server";
import { bookableDay, dayAvailability } from "@/lib/availability";
import { getBarberBySlug, getServiceBySlug, listBarbers } from "@/lib/catalog";
import { formatTime, isIsoDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const service = getServiceBySlug(params.get("service") ?? "");
  const barberSlug = params.get("barber") ?? "any";
  const date = params.get("date");
  if (!service || !isIsoDate(date)) {
    return NextResponse.json({ error: "service and date are required" }, { status: 400 });
  }
  const barbers = barberSlug === "any" ? listBarbers() : [getBarberBySlug(barberSlug)].filter((b) => !!b);
  if (barbers.length === 0) return NextResponse.json({ error: "unknown barber" }, { status: 400 });

  const open = bookableDay(date) !== null;
  const slots = open
    ? dayAvailability(barbers, date, service.duration_min).map((s) => ({
        start: s.start,
        label: formatTime(s.start),
      }))
    : [];
  return NextResponse.json({ date, open, slots }, { headers: { "Cache-Control": "no-store" } });
}
