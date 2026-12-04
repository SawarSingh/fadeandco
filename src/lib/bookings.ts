import { randomBytes, timingSafeEqual } from "node:crypto";
import { barberStarts } from "./availability";
import { type Barber, type Service, getBarberBySlug, getServiceBySlug, listBarbers } from "./catalog";
import { db, isUniqueViolation, transaction } from "./db";
import { sendMail } from "./mail";
import { shop, siteUrl } from "./shop";
import { addDays, formatDate, formatPrice, formatTime, isIsoDate, shopNow } from "./time";

export type BookingStatus = "confirmed" | "completed" | "no_show" | "cancelled";

export type Booking = {
  id: number;
  ref: string;
  manage_token: string;
  service_id: number;
  barber_id: number;
  date: string;
  start_min: number;
  end_min: number;
  customer_name: string;
  email: string;
  phone: string;
  notes: string;
  price_cents: number;
  status: BookingStatus;
  created_at: string;
  cancelled_at: string | null;
  reminder_sent_at: string | null;
};

export type BookingDetail = Booking & {
  service_name: string;
  barber_name: string;
  duration_min: number;
};

export type BookingInput = {
  service: string;
  barber: string; // barber slug or "any"
  date: string;
  start: number;
  name: string;
  email: string;
  phone?: string;
  notes?: string;
};

export type BookingResult =
  | { ok: true; booking: BookingDetail }
  | { ok: false; code: "invalid" | "slot_taken"; message: string; field?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newRef() {
  const bytes = randomBytes(6);
  return [...bytes].map((b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("");
}

function validate(input: BookingInput) {
  const name = String(input.name ?? "").trim();
  const email = String(input.email ?? "").trim().toLowerCase();
  const phone = String(input.phone ?? "").trim();
  const notes = String(input.notes ?? "").trim();
  if (name.length < 2 || name.length > 80) return { field: "name", message: "Please enter your name." };
  if (!EMAIL.test(email) || email.length > 200)
    return { field: "email", message: "Please enter a valid email address." };
  if (phone && !/^[+()\-.\s\d]{7,25}$/.test(phone))
    return { field: "phone", message: "Please enter a valid phone number, or leave it blank." };
  if (notes.length > 500) return { field: "notes", message: "Notes can be up to 500 characters." };
  if (!isIsoDate(input.date)) return { field: "date", message: "Please choose a date." };
  if (!Number.isInteger(input.start)) return { field: "start", message: "Please choose a time." };
  return { clean: { name, email, phone, notes } };
}

/**
 * Creates a booking. Hours, lead time and the booking window are checked here,
 * and the slots table's primary key is the final guard against double booking:
 * if two requests race for the same slot, only one insert can succeed.
 */
export function createBooking(input: BookingInput, now = shopNow()): BookingResult {
  const checked = validate(input);
  if (!checked.clean) return { ok: false, code: "invalid", field: checked.field, message: checked.message };
  const { clean } = checked;

  const service = getServiceBySlug(input.service);
  if (!service) return { ok: false, code: "invalid", field: "service", message: "Please choose a service." };

  let candidates: Barber[];
  if (input.barber === "any") {
    candidates = listBarbers();
  } else {
    const barber = getBarberBySlug(input.barber);
    if (!barber) return { ok: false, code: "invalid", field: "barber", message: "Please choose a barber." };
    candidates = [barber];
  }

  const free = candidates.filter((b) =>
    barberStarts(b.id, input.date, service.duration_min, now).includes(input.start),
  );
  if (free.length === 0) {
    return {
      ok: false,
      code: "slot_taken",
      message: "Sorry, that time is no longer available. Please pick another.",
    };
  }

  // With "any barber", spread the day's work: pick whoever has the fewest bookings.
  const load = (barberId: number) =>
    (
      db
        .prepare("SELECT COUNT(*) AS n FROM bookings WHERE barber_id = ? AND date = ? AND status = 'confirmed'")
        .get(barberId, input.date) as { n: number }
    ).n;
  const ordered = [...free].sort((a, b) => load(a.id) - load(b.id) || a.sort - b.sort);

  for (const barber of ordered) {
    try {
      const id = transaction(() => insertBooking(service, barber, input.date, input.start, clean));
      const booking = getBookingById(id)!;
      void sendConfirmation(booking);
      return { ok: true, booking };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Someone took this barber's slot a moment ago; try the next free barber.
    }
  }
  return {
    ok: false,
    code: "slot_taken",
    message: "Sorry, that time was just booked by someone else. Please pick another.",
  };
}

function insertBooking(
  service: Service,
  barber: Barber,
  date: string,
  start: number,
  customer: { name: string; email: string; phone: string; notes: string },
) {
  let ref = newRef();
  while (db.prepare("SELECT 1 FROM bookings WHERE ref = ?").get(ref)) ref = newRef();
  const end = start + service.duration_min;
  const result = db
    .prepare(
      `INSERT INTO bookings (ref, manage_token, service_id, barber_id, date, start_min, end_min,
        customer_name, email, phone, notes, price_cents, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      ref,
      randomBytes(24).toString("hex"),
      service.id,
      barber.id,
      date,
      start,
      end,
      customer.name,
      customer.email,
      customer.phone,
      customer.notes,
      service.price_cents,
      new Date().toISOString(),
    );
  const id = Number(result.lastInsertRowid);
  const insertSlot = db.prepare("INSERT INTO slots (barber_id, date, slot_min, booking_id) VALUES (?, ?, ?, ?)");
  for (let m = start; m < end; m += shop.slotMinutes) insertSlot.run(barber.id, date, m, id);
  return id;
}

const DETAIL_SQL = `
  SELECT b.*, s.name AS service_name, s.duration_min AS duration_min, br.name AS barber_name
  FROM bookings b
  JOIN services s ON s.id = b.service_id
  JOIN barbers br ON br.id = b.barber_id`;

export function getBookingById(id: number) {
  return db.prepare(`${DETAIL_SQL} WHERE b.id = ?`).get(id) as unknown as BookingDetail | undefined;
}

/** Looks a booking up by its reference, only if the private manage token matches. */
export function getBookingForCustomer(ref: string, token: string) {
  const booking = db.prepare(`${DETAIL_SQL} WHERE b.ref = ?`).get(ref.toUpperCase()) as unknown as
    | BookingDetail
    | undefined;
  if (!booking || typeof token !== "string") return undefined;
  const a = Buffer.from(booking.manage_token);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b) ? booking : undefined;
}

export function listBookingsOn(date: string) {
  return db
    .prepare(`${DETAIL_SQL} WHERE b.date = ? ORDER BY b.start_min, br.sort`)
    .all(date) as unknown as BookingDetail[];
}

export function canCustomerCancel(booking: Booking, now = shopNow()) {
  if (booking.status !== "confirmed") return false;
  return minutesUntil(booking.date, booking.start_min, now) >= shop.cancelCutoffMinutes;
}

export function minutesUntil(date: string, start: number, now = shopNow()) {
  const dayDiff = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) / 86_400_000;
  return dayDiff * 1440 + start - now.minutes;
}

export function cancelBooking(id: number, by: "customer" | "shop") {
  const booking = getBookingById(id);
  if (!booking || booking.status !== "confirmed") return false;
  transaction(() => {
    db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      id,
    );
    db.prepare("DELETE FROM slots WHERE booking_id = ?").run(id);
  });
  void sendMail({
    to: booking.email,
    subject: `Cancelled: ${booking.service_name} on ${formatDate(booking.date, "short")}`,
    body: [
      `Hi ${booking.customer_name},`,
      "",
      by === "customer"
        ? "Your appointment has been cancelled as requested."
        : `${shop.name} had to cancel your appointment. Sorry for the trouble.`,
      "",
      `${booking.service_name} with ${booking.barber_name}`,
      `${formatDate(booking.date)} at ${formatTime(booking.start_min)}`,
      "",
      `Book another time: ${siteUrl()}/book`,
    ].join("\n"),
  });
  return true;
}

export function setBookingStatus(id: number, status: "completed" | "no_show") {
  const result = db
    .prepare("UPDATE bookings SET status = ? WHERE id = ? AND status IN ('confirmed', 'completed', 'no_show')")
    .run(status, id);
  return result.changes > 0;
}

function manageLink(booking: Booking) {
  return `${siteUrl()}/booking/${booking.ref}?t=${booking.manage_token}`;
}

function appointmentLines(booking: BookingDetail) {
  const a = shop.address;
  return [
    `${booking.service_name} with ${booking.barber_name}`,
    `${formatDate(booking.date)} at ${formatTime(booking.start_min)} (${booking.duration_min} min)`,
    `${formatPrice(booking.price_cents)}, paid in the shop`,
    "",
    `${shop.legalName}, ${a.street}, ${a.city}, ${a.region} ${a.postalCode}`,
    `Booking reference: ${booking.ref}`,
  ];
}

function sendConfirmation(booking: BookingDetail) {
  return sendMail({
    to: booking.email,
    subject: `Booked: ${booking.service_name} on ${formatDate(booking.date, "short")} at ${formatTime(booking.start_min)}`,
    body: [
      `Hi ${booking.customer_name},`,
      "",
      "You're booked in. See you soon.",
      "",
      ...appointmentLines(booking),
      "",
      `Need to cancel? You can do it online up to ${shop.cancelCutoffMinutes / 60} hours before:`,
      manageLink(booking),
    ].join("\n"),
  });
}

/** Sends reminders for tomorrow's confirmed bookings that haven't had one yet. */
export async function sendDueReminders(now = shopNow()) {
  const tomorrow = addDays(now.date, 1);
  const due = db
    .prepare(`${DETAIL_SQL} WHERE b.date = ? AND b.status = 'confirmed' AND b.reminder_sent_at IS NULL`)
    .all(tomorrow) as unknown as BookingDetail[];
  for (const booking of due) {
    await sendMail({
      to: booking.email,
      subject: `Reminder: ${booking.service_name} tomorrow at ${formatTime(booking.start_min)}`,
      body: [
        `Hi ${booking.customer_name},`,
        "",
        "A quick reminder about your appointment tomorrow.",
        "",
        ...appointmentLines(booking),
        "",
        `Can't make it? Please cancel so someone else can have the slot: ${manageLink(booking)}`,
      ].join("\n"),
    });
    db.prepare("UPDATE bookings SET reminder_sent_at = ? WHERE id = ?").run(new Date().toISOString(), booking.id);
  }
  return due.length;
}

export type Block = {
  id: number;
  barber_id: number;
  barber_name: string;
  date: string;
  start_min: number;
  end_min: number;
  reason: string;
};

export function listBlocksOn(date: string) {
  return db
    .prepare(
      `SELECT bl.*, br.name AS barber_name FROM blocks bl JOIN barbers br ON br.id = bl.barber_id
       WHERE bl.date = ? ORDER BY bl.start_min`,
    )
    .all(date) as unknown as Block[];
}

/** Blocks time off for a barber. Fails if it overlaps a booking or another block. */
export function addBlock(barberId: number, date: string, start: number, end: number, reason: string) {
  if (!isIsoDate(date) || end <= start || start % shop.slotMinutes || end % shop.slotMinutes) {
    return { ok: false as const, message: "Choose a valid time range." };
  }
  try {
    transaction(() => {
      const result = db
        .prepare("INSERT INTO blocks (barber_id, date, start_min, end_min, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)")
        .run(barberId, date, start, end, reason.slice(0, 120), new Date().toISOString());
      const blockId = Number(result.lastInsertRowid);
      const insert = db.prepare("INSERT INTO slots (barber_id, date, slot_min, block_id) VALUES (?, ?, ?, ?)");
      for (let m = start; m < end; m += shop.slotMinutes) insert.run(barberId, date, m, blockId);
    });
    return { ok: true as const };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false as const, message: "That time overlaps an existing booking or block." };
    }
    throw error;
  }
}

export function removeBlock(id: number) {
  db.prepare("DELETE FROM blocks WHERE id = ?").run(id);
}
