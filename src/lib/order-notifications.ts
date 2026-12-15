import "server-only";
import type { Order } from "@/lib/types";

function singleLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export async function sendNewOrderNotification(order: Order): Promise<void> {
  await Promise.all([sendOrderEmail(order), sendOrderWhatsApp(order)]);
}

async function sendOrderEmail(order: Order): Promise<void> {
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

function templateText(value: string, limit: number): string {
  const chars = Array.from(singleLine(value) || "—");
  return chars.length <= limit ? chars.join("") : `${chars.slice(0, limit - 1).join("")}…`;
}

async function sendOrderWhatsApp(order: Order): Promise<void> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const to = process.env.ORDER_NOTIFICATION_WHATSAPP_TO?.trim().replace(/^\+/, "");
  if (!token || !phoneNumberId || !to) return;

  if (!/^\d+$/.test(phoneNumberId) || !/^[1-9]\d{7,14}$/.test(to)) {
    console.error("Invalid WhatsApp order notification configuration", order.id);
    return;
  }

  try {
    const items = order.items.map(({ name, qty }) => `${singleLine(name)} × ${qty}`).join("; ");
    const parameters = [order.id, templateText(order.customer.name, 100), templateText(items, 600)]
      .map((text) => ({ type: "text", text }));
    const response = await fetch(`https://graph.facebook.com/v25.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: "deritz_new_booking",
          language: { code: "en_US" },
          components: [{ type: "body", parameters }],
        },
      }),
      signal: AbortSignal.timeout(4_000),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      const code = result?.error?.code;
      console.error("WhatsApp order notification failed", order.id, response.status,
        typeof code === "number" ? code : "no Meta error code");
    }
  } catch {
    console.error("Could not send WhatsApp order notification", order.id);
  }
}
