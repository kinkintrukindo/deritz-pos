import "server-only";
import type { Order } from "@/lib/types";

function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export async function sendNewOrderNotification(order: Order): Promise<void> {
  await Promise.all([sendOrderEmail(order), sendOrderSms(order)]);
}

async function sendOrderEmail(order: Order): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_NOTIFICATION_FROM;
  const to = process.env.ORDER_NOTIFICATION_TO;
  const copyTo = process.env.ORDER_NOTIFICATION_BCC?.trim();
  if (!apiKey || !from || !to) return;

  try {
    const adminUrl = new URL(
      "/admin/orders",
      process.env.NEXT_PUBLIC_APP_URL || "https://www.de-ritz.com",
    );
    const items = order.items.map(({ name, qty }) => `- ${singleLine(name)} × ${qty}`);
    const message = JSON.stringify({
      from,
      to: [to],
      ...(copyTo && copyTo.toLowerCase() !== to.trim().toLowerCase() ? { bcc: [copyTo] } : {}),
      subject: `De Ritz — New booking ${order.id}`,
      text: [
        `Booking ID: ${order.id}`,
        `Client Name: ${singleLine(order.customer.name)}`,
        "Orders:",
        ...items,
        "",
        "Review this order in Admin → Orders.",
        adminUrl.href,
      ].join("\n"),
    });
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `new-order/${order.id}/${order.createdAt}`,
    };

    // Retry transient delivery failures once. Reuse the key if the first request timed out.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: message,
        signal: AbortSignal.timeout(4_000),
      }).catch(() => null);

      if (response?.ok) return;
      if (attempt === 1 || (response && response.status < 500)) {
        console.error("Order notification failed", order.id, response?.status ?? "network error");
        return;
      }
    }
  } catch {
    console.error("Could not prepare order notification", order.id);
  }
}

function shorten(value: string, limit: number): string {
  const chars = Array.from(value || "-");
  return chars.length <= limit ? chars.join("") : `${chars.slice(0, limit - 3).join("")}...`;
}

async function sendOrderSms(order: Order): Promise<void> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const keySid = process.env.TWILIO_API_KEY_SID?.trim();
  const keySecret = process.env.TWILIO_API_KEY_SECRET?.trim();
  const serviceSid = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim();
  const to = process.env.ORDER_NOTIFICATION_SMS_TO?.trim();
  if (!accountSid || !keySid || !keySecret || !serviceSid || !to) return;

  if (!/^AC[0-9a-f]{32}$/i.test(accountSid) || !/^SK[0-9a-f]{32}$/i.test(keySid) ||
      !/^MG[0-9a-f]{32}$/i.test(serviceSid) || !/^\+[1-9]\d{7,14}$/.test(to)) {
    console.error("Invalid SMS order notification configuration", order.id);
    return;
  }

  try {
    const client = shorten(singleLine(order.customer.name), 35);
    const items = order.items.map(({ name, qty }) => `${singleLine(name)} x ${qty}`).join(", ");
    const prefix = `De Ritz booking ${order.id}\nClient: ${client}\nOrders: `;
    const suffix = "\nSee Admin > Orders.";
    const body = prefix + shorten(items, Math.max(12, 155 - prefix.length - suffix.length)) + suffix;
    const credentials = Buffer.from(`${keySid}:${keySecret}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: { Authorization: `Basic ${credentials}` },
        body: new URLSearchParams({ To: to, MessagingServiceSid: serviceSid, Body: body }),
        signal: AbortSignal.timeout(4_000),
      },
    );

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      const code = result?.code;
      console.error("SMS order notification failed", order.id, response.status,
        typeof code === "number" ? code : "no Twilio error code");
    }
  } catch {
    console.error("Could not send SMS order notification", order.id);
  }
}
