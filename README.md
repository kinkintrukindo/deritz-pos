# deritz-pos

## Staff order email

De Ritz sends an email for each newly saved checkout order, including unpaid orders.
To enable this in Vercel, set these server-side variables for Production and redeploy:

- `RESEND_API_KEY`: a Resend key with send access.
- `ORDER_NOTIFICATION_FROM`: a sender on a domain verified in Resend.
- `ORDER_NOTIFICATION_TO`: the staff email address that receives order alerts.

The email shows the booking ID, client name, and items with quantities. If the email
provider is unavailable, the order stays available in Admin → Orders and the alert
failure is logged in Vercel.

## Staff order WhatsApp

WhatsApp alerts use Meta's WhatsApp Cloud API and trigger on the same saved orders as email.
In WhatsApp Manager, submit an English (US) template named `deritz_new_booking`
with positional variables and this body:

```text
New De Ritz booking
Booking ID: {{1}}
Client Name: {{2}}
Orders: {{3}}
Review the order in De Ritz Admin → Orders. Payment may still be pending.
```

After Meta approves the template, set these server-side variables for Production in Vercel and redeploy:

- `WHATSAPP_ACCESS_TOKEN`: a production token with `whatsapp_business_messaging` access to the sender.
- `WHATSAPP_PHONE_NUMBER_ID`: the sending number's ID shown in Meta. Use a sender separate from the staff recipient.
- `ORDER_NOTIFICATION_WHATSAPP_TO`: the opted-in staff number in international format, including the country code.

WhatsApp shortens long item lists to fit the template. Admin → Orders shows the full order.
Delivery failures are logged in Vercel. Checkout and email delivery run independently of WhatsApp.

De Ritz
