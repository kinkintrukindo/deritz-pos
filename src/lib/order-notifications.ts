import "server-only";
import type { Order } from "@/lib/types";

function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export async function sendNewOrderNotification(order: Order): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_NOTIFICATION_FROM;
  const to = process.env.ORDER_NOTIFICATION_TO;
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
