"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/auth";
import { addBlock, cancelBooking, removeBlock, sendDueReminders, setBookingStatus } from "@/lib/bookings";
import { db } from "@/lib/db";
import { isIsoDate } from "@/lib/time";

export async function login(_: { error?: string } | undefined, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  // A small fixed delay slows down password guessing.
  await new Promise((r) => setTimeout(r, 400));
  if (!checkPassword(password)) return { error: "Wrong password." };
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

function back(date: string, msg?: string): never {
  const query = new URLSearchParams();
  if (isIsoDate(date)) query.set("date", date);
  if (msg) query.set("msg", msg);
  redirect(`/admin?${query}`);
}

export async function updateBooking(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const action = String(formData.get("action"));
  const date = String(formData.get("date") ?? "");
  if (action === "cancel") cancelBooking(id, "shop");
  else if (action === "completed" || action === "no_show") setBookingStatus(id, action);
  revalidatePath("/admin");
  back(date);
}

export async function createBlock(formData: FormData) {
  await requireAdmin();
  const date = String(formData.get("date") ?? "");
  const result = addBlock(
    Number(formData.get("barber")),
    date,
    Number(formData.get("start")),
    Number(formData.get("end")),
    String(formData.get("reason") ?? ""),
  );
  back(date, result.ok ? "Time blocked." : result.message);
}

export async function deleteBlock(formData: FormData) {
  await requireAdmin();
  removeBlock(Number(formData.get("id")));
  back(String(formData.get("date") ?? ""), "Block removed.");
}

export async function runReminders(formData: FormData) {
  await requireAdmin();
  const sent = await sendDueReminders();
  back(String(formData.get("date") ?? ""), `${sent} reminder${sent === 1 ? "" : "s"} sent for tomorrow.`);
}

export async function saveService(formData: FormData) {
  await requireAdmin();
  const id = Number(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  const price = Math.round(Number(formData.get("price")) * 100);
  const duration = Number(formData.get("duration"));
  const active = formData.get("active") === "on" ? 1 : 0;
  if (!name || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration <= 0 || duration % 15) {
    redirect("/admin/services?msg=Check the name, price and length (length must be a multiple of 15).");
  }
  db.prepare("UPDATE services SET name = ?, price_cents = ?, duration_min = ?, active = ? WHERE id = ?").run(
    name,
    price,
    duration,
    active,
    id,
  );
  revalidatePath("/", "layout");
  redirect("/admin/services?msg=Saved.");
}
