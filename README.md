# Fade & Co. — barbershop booking site (concept build)

A booking website for an independent barbershop. Fade & Co. is a fictional shop. The requirements
come from problems a real salon owner described publicly: slow mobile pages, double bookings,
unconfirmed appointments, unclear prices, plugin updates breaking the site, and weak local search.

Next.js App Router, TypeScript, Tailwind v4, SQLite via `node:sqlite`. No other runtime dependencies.

## What it does

**For clients**
- Services and prices, barbers, opening hours and location on one fast page.
- Book in four steps: service → barber (or "any barber") → date and time → details.
- Only real free times are shown, with a 1-hour lead time and a 21-day window.
- Confirmation email with a private link to view, cancel (up to 2 hours before) or add to a calendar (.ics).
- Reminder email the day before.

**For the shop** (`/admin`, password-protected)
- Day schedule with expected takings; mark bookings done, no-show or cancelled.
- Block off time (lunch, breaks, days off) so it can't be booked.
- Edit service names, prices, lengths, and turn services on or off.
- Email log of every confirmation, reminder and cancellation.

**Under the hood**
- Double booking is prevented by the database itself: every booking holds one row per
  15-minute slot, keyed on (barber, date, slot), so two bookings can never hold the same slot.
- "Any barber" picks the free barber with the fewest bookings that day.
- Local business structured data (schema.org `BarberShop`), sitemap and robots.
- Honeypot field against form spam.

## Commands

- `npm run dev` — dev server on http://localhost:3000
- `npm test` — booking and availability tests (`node:test`)
- `npm run typecheck`, `npm run lint`, `npm run build`

## Environment

Copy `.env.example` to `.env.local` and fill in at least `ADMIN_PASSWORD` and `SESSION_SECRET`.
Without `RESEND_API_KEY` and `MAIL_FROM`, emails are recorded in `/admin/outbox` instead of being sent.
`GET /api/cron/reminders` with `Authorization: Bearer $CRON_SECRET` sends tomorrow's reminders; run it daily.

Shop details (name, address, hours, time zone, booking rules) live in `src/lib/shop.ts`.

## Deploying

The `Dockerfile` builds a production image. SQLite needs a persistent disk, so mount a volume at
`/app/data` (the default `DB_PATH` is `/app/data/fadeandco.db`). The live demo runs on Railway this way.

Set `ADMIN_PASSWORD`, `SESSION_SECRET`, `SITE_URL` and `CRON_SECRET` on the host. `DEMO_MODE=1` shows a
banner saying bookings aren't real, for public demos. A serverless host like Vercel would need the data
layer moved to a hosted database first.
