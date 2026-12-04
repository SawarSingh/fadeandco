import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import Link from "next/link";
import { isDemo, shop, siteUrl, weekdayNames } from "@/lib/shop";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${shop.legalName} · ${shop.address.city} barbershop`,
    template: `%s · ${shop.name}`,
  },
  description: shop.description,
  openGraph: { title: shop.legalName, description: shop.description, type: "website" },
};

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function LocalBusinessSchema() {
  const data = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: shop.legalName,
    description: shop.description,
    url: siteUrl(),
    telephone: shop.phone,
    email: shop.email,
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      streetAddress: shop.address.street,
      addressLocality: shop.address.city,
      addressRegion: shop.address.region,
      postalCode: shop.address.postalCode,
      addressCountry: shop.address.country,
    },
    openingHoursSpecification: shop.hours.flatMap((h, i) =>
      h ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: weekdayNames[i], opens: hhmm(h.open), closes: hhmm(h.close) }] : [],
    ),
    potentialAction: {
      "@type": "ReserveAction",
      target: `${siteUrl()}/book`,
    },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-dvh flex flex-col">
        <LocalBusinessSchema />
        <div className="barber-stripe h-1.5" aria-hidden />
        {isDemo() && (
          <p className="bg-ink px-5 py-2 text-center text-xs text-paper sm:text-sm">
            Demo site for a fictional barbershop. Bookings aren&apos;t real and nobody will contact you. Please use a
            made-up email.
          </p>
        )}
        <header className="border-b border-line">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
            <Link href="/" className="font-display text-2xl font-semibold tracking-tight">
              {shop.name}
            </Link>
            <nav className="flex items-center gap-1 text-sm sm:gap-5">
              <Link href="/#services" className="hidden px-2 py-1 hover:text-oxblood sm:inline">
                Services
              </Link>
              <Link href="/#barbers" className="hidden px-2 py-1 hover:text-oxblood sm:inline">
                Barbers
              </Link>
              <Link href="/#visit" className="hidden px-2 py-1 hover:text-oxblood sm:inline">
                Visit
              </Link>
              <Link
                href="/book"
                className="rounded-full bg-ink px-4 py-2 font-medium text-paper transition hover:bg-oxblood"
              >
                Book now
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line bg-paper-2">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-ink-soft sm:flex-row sm:justify-between">
            <p>
              {shop.legalName} · {shop.address.street}, {shop.address.city}, {shop.address.region}
            </p>
            <p>
              Concept build: a fictional shop used to show a real booking system.{" "}
              <Link href="/admin" className="underline underline-offset-2 hover:text-oxblood">
                Staff
              </Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
