import type { Metadata } from "next";
import { bookableDays } from "@/lib/availability";
import { listBarbers, listServices } from "@/lib/catalog";
import { BookingFlow } from "@/components/booking-flow";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book an appointment",
  description: "Pick a service, a barber and a time. Instant confirmation by email.",
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; barber?: string }>;
}) {
  const params = await searchParams;
  const services = listServices().map(({ slug, name, duration_min, price_cents }) => ({
    slug,
    name,
    duration_min,
    price_cents,
  }));
  const barbers = listBarbers().map(({ slug, name, title }) => ({ slug, name, title }));

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-4xl font-semibold sm:text-5xl">Book an appointment</h1>
      <p className="mt-2 text-ink-soft">Takes about a minute. You&apos;ll get a confirmation email straight away.</p>
      <BookingFlow
        services={services}
        barbers={barbers}
        days={bookableDays()}
        initialService={services.some((s) => s.slug === params.service) ? params.service : undefined}
        initialBarber={barbers.some((b) => b.slug === params.barber) ? params.barber : undefined}
      />
    </div>
  );
}
