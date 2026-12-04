"use server";

import { redirect } from "next/navigation";
import { cancelBooking, canCustomerCancel, getBookingForCustomer } from "@/lib/bookings";

export async function cancelAsCustomer(formData: FormData) {
  const ref = String(formData.get("ref") ?? "");
  const token = String(formData.get("t") ?? "");
  const booking = getBookingForCustomer(ref, token);
  if (!booking) redirect("/");
  if (canCustomerCancel(booking)) cancelBooking(booking.id, "customer");
  redirect(`/booking/${booking.ref}?t=${token}&cancelled=1`);
}
