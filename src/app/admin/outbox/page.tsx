import type { Metadata } from "next";
import { AdminNav } from "@/components/admin-nav";
import { requireAdmin } from "@/lib/auth";
import { listOutbox } from "@/lib/mail";
import { shop } from "@/lib/shop";

export const metadata: Metadata = { title: "Emails", robots: { index: false } };

const tone = { sent: "bg-moss text-paper", logged: "bg-paper-2", failed: "bg-oxblood text-paper" } as const;

export default async function Outbox() {
  await requireAdmin();
  const emails = listOutbox();
  const live = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <AdminNav current="/admin/outbox" />
      <h1 className="font-display text-4xl font-semibold">Emails</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {live
          ? "Confirmations, reminders and cancellations sent to clients (latest 50)."
          : "Email delivery isn't connected, so emails are recorded here instead of being sent (latest 50)."}
      </p>
      {emails.length === 0 ? (
        <p className="mt-8 text-ink-soft">No emails yet.</p>
      ) : (
        <ul className="mt-8 space-y-3">
          {emails.map((e) => (
            <li key={e.id} className="rounded-xl border border-line">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone[e.status]}`}>{e.status}</span>
                  <span className="font-medium">{e.subject}</span>
                  <span className="text-ink-soft">to {e.to_addr}</span>
                  <span className="ml-auto text-xs text-ink-soft">
                    {new Date(e.created_at).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: shop.timeZone,
                    })}
                  </span>
                </summary>
                <pre className="border-t border-line px-4 py-3 font-sans text-sm whitespace-pre-wrap">{e.body}</pre>
                {e.error && <p className="border-t border-line px-4 py-2 text-xs text-oxblood">{e.error}</p>}
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
