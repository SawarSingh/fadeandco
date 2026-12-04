import Link from "next/link";
import { bookableDays, dayAvailability } from "@/lib/availability";
import { listBarbers, listServices } from "@/lib/catalog";
import { shop, weekdayNames } from "@/lib/shop";
import { formatDate, formatDuration, formatPrice, formatTime, shopNow } from "@/lib/time";

export const dynamic = "force-dynamic";

function nextOpening() {
  const now = shopNow();
  const barbers = listBarbers();
  for (const day of bookableDays(now).slice(0, 7)) {
    if (!day.open) continue;
    const slots = dayAvailability(barbers, day.date, 30, now);
    if (slots.length) {
      const when = day.date === now.date ? "Today" : formatDate(day.date, "short");
      return `${when} at ${formatTime(slots[0].start)}`;
    }
  }
  return null;
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .join("");

export default function Home() {
  const services = listServices();
  const barbers = listBarbers();
  const next = nextOpening();
  const todayIndex = new Date(`${shopNow().date}T00:00:00Z`).getUTCDay();

  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-16 pb-20 md:grid-cols-[1.4fr_1fr] md:items-end md:pt-24">
        <div>
          <p className="mb-5 text-xs font-semibold tracking-[0.2em] text-oxblood uppercase">
            Barbershop · {shop.address.city}, {shop.address.region}
          </p>
          <h1 className="font-display text-5xl leading-[1.02] font-semibold tracking-tight sm:text-7xl">
            Sharp cuts.
            <br />
            <span className="text-oxblood italic">On time,</span> every time.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft">{shop.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/book"
              className="rounded-full bg-oxblood px-7 py-3.5 text-base font-semibold text-paper transition hover:bg-oxblood-dark"
            >
              Book an appointment
            </Link>
            <a href="#services" className="px-2 py-3 font-medium underline underline-offset-4 hover:text-oxblood">
              See prices
            </a>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-paper-2 p-6">
          <p className="text-sm text-ink-soft">Next opening</p>
          <p className="mt-1 font-display text-3xl font-semibold">{next ?? "Fully booked this week"}</p>
          <ul className="mt-5 space-y-2 border-t border-line pt-5 text-sm text-ink-soft">
            <li>✓ Instant confirmation by email</li>
            <li>✓ Reminder the day before</li>
            <li>✓ Cancel online up to {shop.cancelCutoffMinutes / 60} hours before</li>
            <li>✓ Pay in the shop, no card needed to book</li>
          </ul>
        </div>
      </section>

      <section id="services" className="scroll-mt-6 border-t border-line">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-4xl font-semibold">Services & prices</h2>
            <p className="hidden text-sm text-ink-soft sm:block">Prices include a hot towel finish.</p>
          </div>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {services.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/book?service=${s.slug}`}
                  className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-5 transition hover:bg-paper-2 sm:grid-cols-[1fr_8rem_6rem_auto] sm:px-3"
                >
                  <div>
                    <p className="font-display text-xl font-semibold group-hover:text-oxblood">{s.name}</p>
                    <p className="text-sm text-ink-soft">{s.description}</p>
                  </div>
                  <p className="hidden text-sm text-ink-soft sm:block">{formatDuration(s.duration_min)}</p>
                  <p className="text-right font-display text-xl font-semibold">{formatPrice(s.price_cents)}</p>
                  <span className="hidden text-sm font-medium text-oxblood sm:block">Book →</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="barbers" className="scroll-mt-6 bg-ink text-paper">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-display text-4xl font-semibold">The barbers</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {barbers.map((b) => (
              <article key={b.id} className="rounded-2xl border border-white/15 p-6">
                <div
                  className="flex size-16 items-center justify-center rounded-full bg-brass font-display text-2xl font-semibold text-ink"
                  aria-hidden
                >
                  {initials(b.name)}
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold">{b.name}</h3>
                <p className="text-sm text-brass">{b.title}</p>
                <p className="mt-3 text-sm text-paper/75">{b.bio}</p>
                <Link
                  href={`/book?barber=${b.slug}`}
                  className="mt-5 inline-block text-sm font-medium underline underline-offset-4 hover:text-brass"
                >
                  Book with {b.name.split(" ")[0]}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="visit" className="scroll-mt-6">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2">
          <div>
            <h2 className="font-display text-4xl font-semibold">Visit</h2>
            <address className="mt-6 not-italic text-lg">
              {shop.address.street}
              <br />
              {shop.address.city}, {shop.address.region} {shop.address.postalCode}
            </address>
            <p className="mt-4 text-ink-soft">
              {shop.phone}
              <br />
              {shop.email}
            </p>
            <p className="mt-6 text-sm text-ink-soft">
              Walk-ins welcome when a chair is free. Booking guarantees your time.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold tracking-[0.2em] text-oxblood uppercase">Opening hours</h3>
            <table className="mt-4 w-full text-left">
              <tbody>
                {[1, 2, 3, 4, 5, 6, 0].map((i) => {
                  const h = shop.hours[i];
                  return (
                    <tr key={i} className={`border-b border-line ${i === todayIndex ? "font-semibold" : ""}`}>
                      <th scope="row" className="py-2.5 font-medium">
                        {weekdayNames[i]}
                        {i === todayIndex && <span className="ml-2 text-xs text-oxblood">Today</span>}
                      </th>
                      <td className="py-2.5 text-right">
                        {h ? `${formatTime(h.open)} – ${formatTime(h.close)}` : "Closed"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
