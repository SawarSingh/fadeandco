import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { canCustomerCancel, getBookingForCustomer } from "@/lib/bookings";
import { shop } from "@/lib/shop";
import { formatDate, formatPrice, formatTime } from "@/lib/time";
import { cancelAsCustomer } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Your booking", robots: { index: false } };

const statusLabel = {
  confirmed: "Confirmed",
  completed: "Completed",
  no_show: "Missed",
  cancelled: "Cancelled",
} as const;

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ t?: string; new?: string; cancelled?: string }>;
}) {
  const { ref } = await params;
  const query = await searchParams;
  const booking = getBookingForCustomer(ref, query.t ?? "");
  if (!booking) notFound();

  const isNew = query.new === "1" && booking.status === "confirmed";
  const cancellable = canCustomerCancel(booking);
  const a = shop.address;

  return (
    <div className="mx-auto max-w-2xl px-5 py-14">
      {isNew && (
        <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-moss px-4 py-1.5 text-sm font-medium text-paper">
          ✓ You&apos;re booked. A confirmation is on its way to {booking.email}.
        </p>
      )}
      {query.cancelled === "1" && booking.status === "cancelled" && (
        <p className="mb-6 rounded-lg bg-paper-2 px-4 py-3 text-sm">Your appointment has been cancelled.</p>
      )}

      <p className="text-xs font-semibold tracking-[0.2em] text-oxblood uppercase">
        Booking {booking.ref} · {statusLabel[booking.status]}
      </p>
      <h1
        className={`mt-3 font-display text-4xl font-semibold sm:text-5xl ${
          booking.status === "cancelled" ? "text-ink-soft line-through" : ""
        }`}
      >
        {formatDate(booking.date)}
        <br />
        at {formatTime(booking.start_min)}
      </h1>

      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-6">
        <div>
          <dt className="text-sm text-ink-soft">Service</dt>
          <dd className="font-medium">{booking.service_name}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Barber</dt>
          <dd className="font-medium">{booking.barber_name}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Length</dt>
          <dd className="font-medium">{booking.end_min - booking.start_min} min</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Price</dt>
          <dd className="font-medium">{formatPrice(booking.price_cents)}, paid in the shop</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-sm text-ink-soft">Where</dt>
          <dd className="font-medium">
            {shop.legalName}, {a.street}, {a.city}, {a.region} {a.postalCode}
          </dd>
        </div>
      </dl>

      {booking.status === "confirmed" && (
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <a
            href={`/api/bookings/${booking.ref}/ics?t=${booking.manage_token}`}
            className="rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper hover:bg-oxblood"
          >
            Add to calendar
          </a>
          {cancellable ? (
            <form action={cancelAsCustomer}>
              <input type="hidden" name="ref" value={booking.ref} />
              <input type="hidden" name="t" value={booking.manage_token} />
              <button className="rounded-full border border-line px-5 py-3 text-sm font-medium hover:border-oxblood hover:text-oxblood">
                Cancel appointment
              </button>
            </form>
          ) : (
            <p className="text-sm text-ink-soft">
              It&apos;s less than {shop.cancelCutoffMinutes / 60} hours to go, so please call {shop.phone} to cancel.
            </p>
          )}
        </div>
      )}

      {booking.status === "cancelled" && (
        <Link
          href="/book"
          className="mt-8 inline-block rounded-full bg-oxblood px-6 py-3 font-semibold text-paper hover:bg-oxblood-dark"
        >
          Book another time
        </Link>
      )}

      <p className="mt-10 text-sm text-ink-soft">
        Keep this page&apos;s link private: anyone with it can cancel this booking.
      </p>
    </div>
  );
}
