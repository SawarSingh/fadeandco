import { db } from "./db";
import { shop } from "./shop";

export type OutboxRow = {
  id: number;
  to_addr: string;
  subject: string;
  body: string;
  status: "logged" | "sent" | "failed";
  error: string | null;
  created_at: string;
};

/**
 * Every email is recorded in the outbox. When RESEND_API_KEY and MAIL_FROM are
 * set it is also delivered through Resend; otherwise it is only logged, which
 * keeps the demo usable without an email provider.
 */
export async function sendMail(message: { to: string; subject: string; body: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  let status: OutboxRow["status"] = "logged";
  let error: string | null = null;

  if (key && from) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `${shop.name} <${from}>`,
          to: [message.to],
          subject: message.subject,
          text: message.body,
        }),
      });
      if (res.ok) status = "sent";
      else {
        status = "failed";
        error = `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`;
      }
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message : String(e);
    }
  }

  db.prepare(
    "INSERT INTO outbox (to_addr, subject, body, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(message.to, message.subject, message.body, status, error, new Date().toISOString());
  return status;
}

export function listOutbox(limit = 50) {
  return db.prepare("SELECT * FROM outbox ORDER BY id DESC LIMIT ?").all(limit) as unknown as OutboxRow[];
}
