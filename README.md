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
De Ritz
