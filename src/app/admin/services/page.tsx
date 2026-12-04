import type { Metadata } from "next";
import { AdminNav, Flash } from "@/components/admin-nav";
import { requireAdmin } from "@/lib/auth";
import { listServices } from "@/lib/catalog";
import { saveService } from "../actions";

export const metadata: Metadata = { title: "Services", robots: { index: false } };

export default async function AdminServices({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  await requireAdmin();
  const { msg } = await searchParams;
  const services = listServices({ includeInactive: true });
  const input = "mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2";

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <AdminNav current="/admin/services" />
      <Flash message={msg} />
      <h1 className="font-display text-4xl font-semibold">Services & prices</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Changes show on the website straight away. Existing bookings keep the price they were booked at.
      </p>
      <div className="mt-8 space-y-3">
        {services.map((s) => (
          <form
            key={s.id}
            action={saveService}
            className="grid items-end gap-3 rounded-xl border border-line p-4 text-sm sm:grid-cols-[1fr_7rem_7rem_auto_auto]"
          >
            <input type="hidden" name="id" value={s.id} />
            <label>
              Name
              <input name="name" defaultValue={s.name} required className={input} />
            </label>
            <label>
              Price ($)
              <input
                name="price"
                type="number"
                min={0}
                step="0.01"
                defaultValue={(s.price_cents / 100).toFixed(2)}
                className={input}
              />
            </label>
            <label>
              Length (min)
              <input name="duration" type="number" min={15} step={15} defaultValue={s.duration_min} className={input} />
            </label>
            <label className="flex items-center gap-2 pb-2.5">
              <input name="active" type="checkbox" defaultChecked={s.active === 1} className="size-4 accent-oxblood" />
              Bookable
            </label>
            <button className="rounded-full bg-ink px-4 py-2 font-medium text-paper hover:bg-oxblood">Save</button>
          </form>
        ))}
      </div>
    </div>
  );
}
