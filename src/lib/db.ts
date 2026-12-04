import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export const dbPath =
  process.env.DB_PATH && process.env.DB_PATH.length > 0
    ? process.env.DB_PATH
    : path.join(process.cwd(), "data", "fadeandco.db");

if (dbPath !== ":memory:") mkdirSync(path.dirname(dbPath), { recursive: true });

const store = globalThis as unknown as { __fadeDb?: DatabaseSync };

export const db = store.__fadeDb ?? new DatabaseSync(dbPath);

if (!store.__fadeDb) {
  db.exec("PRAGMA busy_timeout = 5000");
  if (dbPath !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      duration_min INTEGER NOT NULL CHECK (duration_min > 0),
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS barbers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      bio TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref TEXT NOT NULL UNIQUE,
      manage_token TEXT NOT NULL,
      service_id INTEGER NOT NULL REFERENCES services(id),
      barber_id INTEGER NOT NULL REFERENCES barbers(id),
      date TEXT NOT NULL,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'completed', 'no_show', 'cancelled')),
      created_at TEXT NOT NULL,
      cancelled_at TEXT,
      reminder_sent_at TEXT
    );
    CREATE INDEX IF NOT EXISTS bookings_date ON bookings(date, start_min);

    CREATE TABLE IF NOT EXISTS blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barber_id INTEGER NOT NULL REFERENCES barbers(id),
      date TEXT NOT NULL,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- One row per occupied 15-minute slot. The primary key makes it impossible
    -- for two bookings (or a booking and a block) to hold the same barber's slot.
    CREATE TABLE IF NOT EXISTS slots (
      barber_id INTEGER NOT NULL REFERENCES barbers(id),
      date TEXT NOT NULL,
      slot_min INTEGER NOT NULL,
      booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
      block_id INTEGER REFERENCES blocks(id) ON DELETE CASCADE,
      PRIMARY KEY (barber_id, date, slot_min),
      CHECK ((booking_id IS NULL) <> (block_id IS NULL))
    );

    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_addr TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL,
      error TEXT,
      created_at TEXT NOT NULL
    );
  `);
  seed(db);
  store.__fadeDb = db;
}

function seed(database: DatabaseSync) {
  const count = database.prepare("SELECT COUNT(*) AS n FROM services").get() as { n: number };
  if (count.n > 0) return;

  const services = [
    ["classic-cut", "Classic Cut", "Scissor or clipper cut, washed, styled and finished with a hot towel.", 45, 4000],
    ["skin-fade", "Skin Fade", "Clean fade down to the skin, blended by hand, sharp line-up.", 45, 4500],
    ["beard-trim", "Beard Trim & Shape", "Shape, line-up and trim with a hot towel and beard oil.", 30, 2500],
    ["cut-and-beard", "Cut & Beard", "Any haircut plus a full beard trim and shape.", 75, 6000],
    ["hot-towel-shave", "Hot Towel Shave", "Traditional straight-razor shave with hot towels and balm.", 45, 4500],
    ["kids-cut", "Kids Cut (under 12)", "A patient, no-fuss cut for younger clients.", 30, 2800],
  ] as const;
  const insertService = database.prepare(
    "INSERT INTO services (slug, name, description, duration_min, price_cents, sort) VALUES (?, ?, ?, ?, ?, ?)",
  );
  services.forEach((s, i) => insertService.run(...s, i));

  const barbers = [
    ["marcus", "Marcus Hale", "Owner · Fades", "Fifteen years behind the chair. Known for seamless skin fades and tight line-ups."],
    ["dani", "Dani Ortiz", "Senior barber · Scissor work", "Textured crops, longer styles and anything that needs scissors over clippers."],
    ["theo", "Theo Grant", "Barber · Shaves & beards", "Hot towel shaves and beard sculpting. The calmest chair in the shop."],
  ] as const;
  const insertBarber = database.prepare(
    "INSERT INTO barbers (slug, name, title, bio, sort) VALUES (?, ?, ?, ?, ?)",
  );
  barbers.forEach((b, i) => insertBarber.run(...b, i));
}

export function transaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function isUniqueViolation(error: unknown) {
  return error instanceof Error && /UNIQUE constraint failed|PRIMARY KEY/i.test(error.message);
}
