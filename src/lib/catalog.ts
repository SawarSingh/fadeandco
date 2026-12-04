import { db } from "./db";

export type Service = {
  id: number;
  slug: string;
  name: string;
  description: string;
  duration_min: number;
  price_cents: number;
  active: number;
  sort: number;
};

export type Barber = {
  id: number;
  slug: string;
  name: string;
  title: string;
  bio: string;
  active: number;
  sort: number;
};

export function listServices({ includeInactive = false } = {}) {
  const sql = includeInactive
    ? "SELECT * FROM services ORDER BY sort, id"
    : "SELECT * FROM services WHERE active = 1 ORDER BY sort, id";
  return db.prepare(sql).all() as unknown as Service[];
}

export function listBarbers() {
  return db.prepare("SELECT * FROM barbers WHERE active = 1 ORDER BY sort, id").all() as unknown as Barber[];
}

export function getServiceBySlug(slug: string) {
  return db.prepare("SELECT * FROM services WHERE slug = ? AND active = 1").get(slug) as unknown as
    | Service
    | undefined;
}

export function getBarberBySlug(slug: string) {
  return db.prepare("SELECT * FROM barbers WHERE slug = ? AND active = 1").get(slug) as unknown as
    | Barber
    | undefined;
}
