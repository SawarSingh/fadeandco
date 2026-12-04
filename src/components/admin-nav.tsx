import Link from "next/link";
import { logout } from "@/app/admin/actions";

const links = [
  { href: "/admin", label: "Schedule" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/outbox", label: "Emails" },
];

export function AdminNav({ current }: { current: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
      <nav className="flex gap-1">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={current === l.href ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              current === l.href ? "bg-ink text-paper" : "hover:bg-paper-2"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <form action={logout}>
        <button className="text-sm text-ink-soft underline underline-offset-2 hover:text-oxblood">Sign out</button>
      </form>
    </div>
  );
}

export function Flash({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="status" className="mb-6 rounded-lg bg-paper-2 px-4 py-3 text-sm">
      {message}
    </p>
  );
}
