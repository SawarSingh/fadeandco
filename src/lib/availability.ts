import type { Barber } from "./catalog";
import { db } from "./db";
import { shop } from "./shop";
import { addDays, shopNow, weekday } from "./time";

/**
 * Pure slot search: every start time (aligned to `step`) at which `duration`
 * minutes fit between open and close without touching an occupied slot.
 */
export function freeStarts(options: {
  open: number;
  close: number;
  duration: number;
  occupied: Set<number>;
  earliest?: number;
  step?: number;
}) {
  const step = options.step ?? shop.slotMinutes;
  const earliest = options.earliest ?? 0;
  const starts: number[] = [];
  for (let start = options.open; start + options.duration <= options.close; start += step) {
    if (start < earliest) continue;
    let free = true;
    for (let m = start; m < start + options.duration; m += step) {
      if (options.occupied.has(m)) {
        free = false;
        break;
      }
    }
    if (free) starts.push(start);
  }
  return starts;
}

/** Whether a date is inside the booking window and the shop is open that day. */
export function bookableDay(date: string, now = shopNow()) {
  if (date < now.date || date > addDays(now.date, shop.bookingWindowDays)) return null;
  return shop.hours[weekday(date)] ?? null;
}

export function bookableDays(now = shopNow()) {
  const days: { date: string; open: boolean }[] = [];
  for (let i = 0; i <= shop.bookingWindowDays; i++) {
    const date = addDays(now.date, i);
    days.push({ date, open: shop.hours[weekday(date)] !== null });
  }
  return days;
}

export function occupiedSlots(barberId: number, date: string) {
  const rows = db
    .prepare("SELECT slot_min FROM slots WHERE barber_id = ? AND date = ?")
    .all(barberId, date) as { slot_min: number }[];
  return new Set(rows.map((r) => r.slot_min));
}

/** Free start times for one barber on one date, honouring hours and lead time. */
export function barberStarts(barberId: number, date: string, duration: number, now = shopNow()) {
  const hours = bookableDay(date, now);
  if (!hours) return [];
  const earliest = date === now.date ? now.minutes + shop.leadMinutes : 0;
  return freeStarts({
    open: hours.open,
    close: hours.close,
    duration,
    occupied: occupiedSlots(barberId, date),
    earliest,
  });
}

/** Start time → barbers free at that time, across the given barbers. */
export function dayAvailability(barbers: Barber[], date: string, duration: number, now = shopNow()) {
  const byStart = new Map<number, number[]>();
  for (const barber of barbers) {
    for (const start of barberStarts(barber.id, date, duration, now)) {
      const list = byStart.get(start) ?? [];
      list.push(barber.id);
      byStart.set(start, list);
    }
  }
  return [...byStart.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start, barberIds]) => ({ start, barberIds }));
}
