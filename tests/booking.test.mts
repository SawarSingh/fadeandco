import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DB_PATH = ":memory:";
process.env.SITE_URL = "http://localhost:3000";

const { freeStarts, barberStarts } = await import("../src/lib/availability");
const { createBooking, cancelBooking, addBlock, canCustomerCancel } = await import("../src/lib/bookings");
const { getBarberBySlug } = await import("../src/lib/catalog");

// 2027-01-05 is a Tuesday (open 9:00–19:00). "Now" is 8:00 that morning.
const now = { date: "2027-01-05", minutes: 8 * 60 };
const customer = { name: "Test Client", email: "test@example.com" };

test("freeStarts skips occupied slots and respects closing time", () => {
  const occupied = new Set([600, 615]); // 10:00–10:30 taken
  const starts = freeStarts({ open: 540, close: 660, duration: 30, occupied, step: 15 });
  assert.deepEqual(starts, [540, 555, 570, 630]);
});

test("a booked slot can't be booked again for the same barber", () => {
  const first = createBooking(
    { service: "classic-cut", barber: "marcus", date: now.date, start: 600, ...customer },
    now,
  );
  assert.equal(first.ok, true);

  const clash = createBooking(
    { service: "beard-trim", barber: "marcus", date: now.date, start: 630, ...customer },
    now,
  );
  assert.equal(clash.ok, false);
  assert.equal(!clash.ok && clash.code, "slot_taken");
});

test("'any barber' falls through to a free barber", () => {
  const res = createBooking({ service: "classic-cut", barber: "any", date: now.date, start: 600, ...customer }, now);
  assert.equal(res.ok, true);
  assert.notEqual(res.ok && res.booking.barber_name, "Marcus Hale");
});

test("lead time, closed days and out-of-hours times are rejected", () => {
  const tooSoon = createBooking({ service: "classic-cut", barber: "dani", date: now.date, start: 540, ...customer }, {
    date: now.date,
    minutes: 8 * 60 + 30,
  });
  assert.equal(tooSoon.ok, false);

  const monday = createBooking({ service: "classic-cut", barber: "dani", date: "2027-01-11", start: 600, ...customer }, now);
  assert.equal(monday.ok, false);

  const late = createBooking({ service: "classic-cut", barber: "dani", date: now.date, start: 18 * 60 + 30, ...customer }, now);
  assert.equal(late.ok, false);
});

test("invalid customer details are rejected with the field name", () => {
  const res = createBooking(
    { service: "classic-cut", barber: "dani", date: now.date, start: 900, name: "A", email: "nope" },
    now,
  );
  assert.equal(res.ok, false);
  assert.equal(!res.ok && res.field, "name");
});

test("cancelling frees the slot again", () => {
  const theo = getBarberBySlug("theo")!;
  const res = createBooking({ service: "hot-towel-shave", barber: "theo", date: now.date, start: 720, ...customer }, now);
  assert.ok(res.ok);
  assert.ok(!barberStarts(theo.id, now.date, 45, now).includes(720));
  assert.equal(cancelBooking(res.booking.id, "shop"), true);
  assert.ok(barberStarts(theo.id, now.date, 45, now).includes(720));
});

test("blocks can't overlap bookings, and block time isn't bookable", () => {
  const dani = getBarberBySlug("dani")!;
  const booked = createBooking({ service: "classic-cut", barber: "dani", date: now.date, start: 840, ...customer }, now);
  assert.ok(booked.ok);
  assert.equal(addBlock(dani.id, now.date, 810, 870, "Lunch").ok, false);
  assert.equal(addBlock(dani.id, now.date, 900, 960, "Lunch").ok, true);
  assert.ok(!barberStarts(dani.id, now.date, 30, now).includes(915));
});

test("customers can cancel only before the cutoff", () => {
  const res = createBooking({ service: "classic-cut", barber: "theo", date: now.date, start: 960, ...customer }, now);
  assert.ok(res.ok);
  assert.equal(canCustomerCancel(res.booking, now), true);
  assert.equal(canCustomerCancel(res.booking, { date: now.date, minutes: 900 }), false);
  assert.equal(canCustomerCancel(res.booking, { date: "2027-01-04", minutes: 1400 }), true);
});

test("the database itself refuses two holders of the same slot", async () => {
  const { db, isUniqueViolation } = await import("../src/lib/db");
  const marcus = getBarberBySlug("marcus")!;
  // 10:00 on the test day is already held by the first booking above.
  assert.throws(
    () => db.prepare("INSERT INTO slots (barber_id, date, slot_min, block_id) VALUES (?, ?, ?, NULL)").run(marcus.id, now.date, 600),
    (e) => isUniqueViolation(e) || /CHECK constraint/.test(String(e)),
  );
  const res = addBlock(marcus.id, now.date, 600, 615, "race");
  assert.equal(res.ok, false);
});
