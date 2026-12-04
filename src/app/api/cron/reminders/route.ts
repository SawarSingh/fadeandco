import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/bookings";

export const dynamic = "force-dynamic";

// Call once a day (for example from a cron job) with: Authorization: Bearer $CRON_SECRET
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const sent = await sendDueReminders();
  return NextResponse.json({ sent });
}
