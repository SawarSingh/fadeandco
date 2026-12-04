import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="font-display text-4xl font-semibold">Page not found</h1>
      <p className="mt-3 text-ink-soft">
        If you followed a booking link, check that you copied the whole link from your email.
      </p>
      <Link href="/" className="mt-8 inline-block rounded-full bg-ink px-6 py-3 font-medium text-paper hover:bg-oxblood">
        Back to home
      </Link>
    </div>
  );
}
