"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type ServiceOption = { slug: string; name: string; duration_min: number; price_cents: number };
type BarberOption = { slug: string; name: string; title: string };
type Day = { date: string; open: boolean };
type Slot = { start: number; label: string };

const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);

const dayParts = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(d);
  return { weekday: f({ weekday: "short" }), day: f({ day: "numeric" }), month: f({ month: "short" }), long: f({ weekday: "long", month: "long", day: "numeric" }) };
};

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-7 first:pt-0">
      <h2 className="flex items-center gap-3 font-display text-2xl font-semibold">
        <span
          className={`flex size-8 items-center justify-center rounded-full text-sm font-sans ${
            done ? "bg-moss text-paper" : "bg-ink text-paper"
          }`}
          aria-hidden
        >
          {done ? "✓" : n}
        </span>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const choice = (selected: boolean) =>
  `rounded-xl border px-4 py-3 text-left transition ${
    selected ? "border-ink bg-ink text-paper" : "border-line bg-paper hover:border-ink"
  }`;

export function BookingFlow(props: {
  services: ServiceOption[];
  barbers: BarberOption[];
  days: Day[];
  initialService?: string;
  initialBarber?: string;
}) {
  const router = useRouter();
  const [service, setService] = useState(props.initialService ?? "");
  const [barber, setBarber] = useState(props.initialBarber ?? "any");
  const [date, setDate] = useState(props.days.find((d) => d.open)?.date ?? props.days[0].date);
  const [start, setStart] = useState<number | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState({ name: "", email: "", phone: "", notes: "", website: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const selectedService = props.services.find((s) => s.slug === service);
  const selectedBarber = props.barbers.find((b) => b.slug === barber);
  const selectedSlot = slots?.find((s) => s.start === start);

  useEffect(() => {
    if (!service) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ service, barber, date });
    fetch(`/api/availability?${query}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { slots: Slot[] }) => {
        setSlots(data.slots);
        setLoadError(false);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setLoadError(true);
      });
    return () => controller.abort();
  }, [service, barber, date, reload]);

  // Any change to service, barber or date invalidates the chosen time and the loaded slots.
  const resetTime = () => {
    setStart(null);
    setSlots(null);
    setError(null);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedService || start === null) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service, barber, date, start, ...form }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/booking/${data.ref}?t=${data.token}&new=1`);
        return;
      }
      setError({ message: data.error ?? "Something went wrong.", field: data.field });
      if (res.status === 409) {
        setStart(null);
        setReload((n) => n + 1);
      }
    } catch {
      setError({ message: "Couldn't reach the server. Check your connection and try again." });
    }
    setSubmitting(false);
  }

  const fieldClass = (name: string) =>
    `mt-1 w-full rounded-lg border bg-paper px-3 py-2.5 outline-none focus:border-ink ${
      error?.field === name ? "border-oxblood" : "border-line"
    }`;

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <Step n={1} title="Choose a service" done={!!selectedService}>
          <div className="grid gap-3 sm:grid-cols-2">
            {props.services.map((s) => (
              <button
                key={s.slug}
                type="button"
                aria-pressed={service === s.slug}
                onClick={() => {
                  setService(s.slug);
                  resetTime();
                }}
                className={`${choice(service === s.slug)} flex items-center justify-between gap-3`}
              >
                <span>
                  <span className="block font-medium">{s.name}</span>
                  <span className="text-sm opacity-70">{s.duration_min} min</span>
                </span>
                <span className="font-display text-lg font-semibold">{money(s.price_cents)}</span>
              </button>
            ))}
          </div>
        </Step>

        <Step n={2} title="Choose a barber" done={!!selectedService}>
          <div className="grid gap-3 sm:grid-cols-2">
            {[{ slug: "any", name: "Any barber", title: "First available chair" }, ...props.barbers].map((b) => (
              <button
                key={b.slug}
                type="button"
                aria-pressed={barber === b.slug}
                onClick={() => {
                  setBarber(b.slug);
                  resetTime();
                }}
                className={choice(barber === b.slug)}
              >
                <span className="block font-medium">{b.name}</span>
                <span className="text-sm opacity-70">{b.title}</span>
              </button>
            ))}
          </div>
        </Step>

        <Step n={3} title="Pick a date and time" done={start !== null}>
          <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2" role="listbox" aria-label="Date">
            {props.days.map((d) => {
              const p = dayParts(d.date);
              const selected = d.date === date;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  aria-label={d.open ? p.long : `${p.long}, closed`}
                  disabled={!d.open}
                  onClick={() => {
                    setDate(d.date);
                    resetTime();
                  }}
                  className={`flex w-16 shrink-0 snap-start flex-col items-center rounded-xl border py-2.5 transition ${
                    selected
                      ? "border-ink bg-ink text-paper"
                      : d.open
                        ? "border-line hover:border-ink"
                        : "cursor-not-allowed border-transparent text-ink-soft/40 line-through"
                  }`}
                >
                  <span className="text-xs uppercase">{p.weekday}</span>
                  <span className="font-display text-xl font-semibold">{p.day}</span>
                  <span className="text-xs">{p.month}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5" aria-live="polite">
            {!selectedService ? (
              <p className="text-ink-soft">Choose a service to see open times.</p>
            ) : loadError ? (
              <p className="text-oxblood">
                Couldn&apos;t load times.{" "}
                <button type="button" className="underline" onClick={() => setReload((n) => n + 1)}>
                  Try again
                </button>
              </p>
            ) : slots === null ? (
              <p className="text-ink-soft">Loading open times…</p>
            ) : slots.length === 0 ? (
              <p className="text-ink-soft">
                No open times on {dayParts(date).long}
                {barber !== "any" ? " with this barber. Try another day or “Any barber”." : ". Try another day."}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {slots.map((s) => (
                  <button
                    key={s.start}
                    type="button"
                    aria-pressed={start === s.start}
                    onClick={() => {
                      setStart(s.start);
                      setError(null);
                    }}
                    className={`rounded-lg border py-2.5 text-sm font-medium transition ${
                      start === s.start ? "border-oxblood bg-oxblood text-paper" : "border-line hover:border-ink"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </Step>

        <Step n={4} title="Your details">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
            <label className="text-sm font-medium">
              Name
              <input
                className={fieldClass("name")}
                autoComplete="name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="text-sm font-medium">
              Email
              <input
                className={fieldClass("email")}
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label className="text-sm font-medium">
              Phone <span className="font-normal text-ink-soft">(optional)</span>
              <input
                className={fieldClass("phone")}
                type="tel"
                autoComplete="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label className="text-sm font-medium">
              Notes for your barber <span className="font-normal text-ink-soft">(optional)</span>
              <input
                className={fieldClass("notes")}
                maxLength={500}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="hidden"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />
            {error && (
              <p role="alert" className="rounded-lg bg-oxblood/10 px-4 py-3 text-sm text-oxblood sm:col-span-2">
                {error.message}
              </p>
            )}
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={!selectedService || start === null || submitting}
                className="w-full rounded-full bg-oxblood px-6 py-3.5 font-semibold text-paper transition hover:bg-oxblood-dark disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
              >
                {submitting ? "Booking…" : "Confirm booking"}
              </button>
              <p className="mt-3 text-xs text-ink-soft">No payment now. Pay in the shop after your cut.</p>
            </div>
          </form>
        </Step>
      </div>

      <aside className="h-fit rounded-2xl border border-line bg-paper-2 p-6 lg:sticky lg:top-6">
        <h2 className="text-xs font-semibold tracking-[0.2em] text-oxblood uppercase">Your booking</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-ink-soft">Service</dt>
            <dd className="font-medium">{selectedService?.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Barber</dt>
            <dd className="font-medium">{selectedBarber?.name ?? "Any barber"}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">When</dt>
            <dd className="font-medium">{selectedSlot ? `${dayParts(date).long}, ${selectedSlot.label}` : "—"}</dd>
          </div>
        </dl>
        {selectedService && (
          <p className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
            <span className="text-sm text-ink-soft">{selectedService.duration_min} min</span>
            <span className="font-display text-2xl font-semibold">{money(selectedService.price_cents)}</span>
          </p>
        )}
      </aside>
    </div>
  );
}
