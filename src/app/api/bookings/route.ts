import { NextResponse } from "next/server";
import { createBooking } from "@/lib/bookings";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  // Honeypot: real people never fill this hidden field.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const result = createBooking({
    service: String(body.service ?? ""),
    barber: String(body.barber ?? "any"),
    date: String(body.date ?? ""),
    start: Number(body.start),
    name: String(body.name ?? ""),
    email: String(body.email ?? ""),
    phone: String(body.phone ?? ""),
    notes: String(body.notes ?? ""),
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.message, code: result.code, field: result.field },
      { status: result.code === "slot_taken" ? 409 : 400 },
    );
  }
  return NextResponse.json({ ref: result.booking.ref, token: result.booking.manage_token }, { status: 201 });
}
