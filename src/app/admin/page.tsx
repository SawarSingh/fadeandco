import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, Flash } from "@/components/admin-nav";
import { requireAdmin } from "@/lib/auth";
import { type BookingStatus, listBlocksOn, listBookingsOn } from "@/lib/bookings";
import { listBarbers } from "@/lib/catalog";
import { shop } from "@/lib/shop";
import { addDays, formatDate, formatPrice, formatTime, isIsoDate, shopNow, weekday } from "@/lib/time";
import { createBlock, deleteBlock, runReminders, updateBooking } from "./actions";

export const metadata: Metadata = { title: "Schedule", robots: { index: false } };

const badge: Record<BookingStatus, string> = {
  confirmed: "bg-ink text-paper",
  completed: "bg-moss text-paper",
  no_show: "bg-brass text-ink",
  cancelled: "bg-paper-2 text-ink-soft line-through",
};
const label: Record<BookingStatus, string> = {
  confirmed: "Confirmed",
  completed: "Done",
  no_show: "No-show",
  cancelled: "Cancelled",
};

function ActionButton({ id, date, action, children }: { id: number; date: string; action: string; children: string }) {
  return (
    <form action={updateBooking}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="action" value={action} />
      <button className="rounded-full border border-line px-3 py-1 text-xs font-medium hover:border-ink">
        {children}
      </button>
    </form>
  );
}

export default async function AdminSchedule({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; msg?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;
  const today = shopNow().date;
  const date = isIsoDate(query.date) ? query.date : today;
  const bookings = listBookingsOn(date);
  const blocks = listBlocksOn(date);
  const barbers = listBarbers();
  const hours = shop.hours[weekday(date)];

  const live = bookings.filter((b) => b.status !== "cancelled");
  const revenue = live.filter((b) => b.status !== "no_show").reduce((sum, b) => sum + b.price_cents, 0);
  const times: number[] = [];
  if (hours) for (let m = hours.open; m <= hours.close; m += shop.slotMinutes) times.push(m);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <AdminNav current="/admin" />
      <Flash message={query.msg} />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">{date === today ? "Today" : date < today ? "Past day" : "Upcoming"}</p>
          <h1 className="font-display text-4xl font-semibold">{formatDate(date)}</h1>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Link href={`/admin?date=${addDays(date, -1)}`} className="rounded-full border border-line px-3 py-1.5 hover:border-ink">
            ← Prev
          </Link>
          <Link href="/admin" className="rounded-full border border-line px-3 py-1.5 hover:border-ink">
            Today
          </Link>
          <Link href={`/admin?date=${addDays(date, 1)}`} className="rounded-full border border-line px-3 py-1.5 hover:border-ink">
            Next →
          </Link>
          <form className="flex items-center gap-2">
            <input type="date" name="date" defaultValue={date} className="rounded-lg border border-line bg-paper px-2 py-1" />
            <button className="rounded-full bg-ink px-3 py-1.5 text-paper">Go</button>
          </form>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-3 gap-3">
        {[
          ["Appointments", String(live.length)],
          ["Expected takings", formatPrice(revenue)],
          ["Hours", hours ? `${formatTime(hours.open)} – ${formatTime(hours.close)}` : "Closed"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-line p-4">
            <dt className="text-xs text-ink-soft">{k}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-semibold">Appointments</h2>
        {bookings.length === 0 ? (
          <p className="mt-4 text-ink-soft">No bookings on this day.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-line text-xs text-ink-soft">
                <tr>
                  <th className="py-2 font-medium">Time</th>
                  <th className="py-2 font-medium">Client</th>
                  <th className="py-2 font-medium">Service</th>
                  <th className="py-2 font-medium">Barber</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {bookings.map((b) => (
                  <tr key={b.id} className={b.status === "cancelled" ? "text-ink-soft" : ""}>
                    <td className="py-3 font-medium whitespace-nowrap">
                      {formatTime(b.start_min)}
                      <span className="block text-xs font-normal text-ink-soft">to {formatTime(b.end_min)}</span>
                    </td>
                    <td className="py-3">
                      {b.customer_name}
                      <span className="block text-xs text-ink-soft">
                        {b.email}
                        {b.phone && ` · ${b.phone}`}
                      </span>
                      {b.notes && <span className="block text-xs italic text-ink-soft">“{b.notes}”</span>}
                    </td>
                    <td className="py-3">
                      {b.service_name}
                      <span className="block text-xs text-ink-soft">{formatPrice(b.price_cents)}</span>
                    </td>
                    <td className="py-3">{b.barber_name}</td>
                    <td className="py-3">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge[b.status]}`}>
                        {label[b.status]}
                      </span>
                    </td>
                    <td className="py-3">
                      {b.status !== "cancelled" && (
                        <div className="flex justify-end gap-1.5">
                          {b.status !== "completed" && (
                            <ActionButton id={b.id} date={date} action="completed">
                              Done
                            </ActionButton>
                          )}
                          {b.status !== "no_show" && (
                            <ActionButton id={b.id} date={date} action="no_show">
                              No-show
                            </ActionButton>
                          )}
                          {b.status === "confirmed" && (
                            <ActionButton id={b.id} date={date} action="cancel">
                              Cancel
                            </ActionButton>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="font-display text-2xl font-semibold">Block off time</h2>
          <p className="mt-1 text-sm text-ink-soft">Lunch, breaks or time off. Blocked time can&apos;t be booked.</p>
          {hours ? (
            <form action={createBlock} className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <input type="hidden" name="date" value={date} />
              <label className="col-span-2">
                Barber
                <select name="barber" className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2">
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                From
                <select name="start" className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2">
                  {times.slice(0, -1).map((m) => (
                    <option key={m} value={m}>
                      {formatTime(m)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Until
                <select
                  name="end"
                  defaultValue={times[Math.min(4, times.length - 1)]}
                  className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
                >
                  {times.slice(1).map((m) => (
                    <option key={m} value={m}>
                      {formatTime(m)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-2">
                Reason <span className="text-ink-soft">(optional)</span>
                <input name="reason" maxLength={120} className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2" />
              </label>
              <button className="col-span-2 rounded-full bg-ink px-4 py-2.5 font-medium text-paper hover:bg-oxblood">
                Block time
              </button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">The shop is closed on this day.</p>
          )}
          {blocks.length > 0 && (
            <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
              {blocks.map((bl) => (
                <li key={bl.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-medium">{bl.barber_name}</span> · {formatTime(bl.start_min)}–{formatTime(bl.end_min)}
                    {bl.reason && <span className="text-ink-soft"> · {bl.reason}</span>}
                  </span>
                  <form action={deleteBlock}>
                    <input type="hidden" name="id" value={bl.id} />
                    <input type="hidden" name="date" value={date} />
                    <button className="text-xs text-oxblood underline">Remove</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-display text-2xl font-semibold">Reminders</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Clients get a reminder email the day before. This normally runs automatically once a day; you can also send
            them now. Each client is only reminded once.
          </p>
          <form action={runReminders} className="mt-4">
            <input type="hidden" name="date" value={date} />
            <button className="rounded-full border border-ink px-4 py-2.5 text-sm font-medium hover:bg-ink hover:text-paper">
              Send tomorrow&apos;s reminders
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
