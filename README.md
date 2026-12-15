# deritz-pos

## Staff order email

De Ritz sends an email for each newly saved checkout order, including unpaid orders.
To enable this in Vercel, set these server-side variables for Production and redeploy:

- `RESEND_API_KEY`: a Resend key with send access.
- `ORDER_NOTIFICATION_FROM`: a sender on a domain verified in Resend.
- `ORDER_NOTIFICATION_TO`: the staff email address that receives order alerts.
- `ORDER_NOTIFICATION_BCC` (optional): a second staff inbox that receives a private copy of each alert.

The email shows the booking ID, client name, and items with quantities. If the email
provider is unavailable, the order stays available in Admin → Orders and the alert
failure is logged in Vercel.

## Staff order SMS

SMS alerts use Twilio Programmable Messaging and trigger on the same saved orders as email.
For Indonesia, register an alphanumeric Sender ID with Twilio and attach the approved sender
to a Messaging Service. Enable Indonesia in the account's Messaging Geographic Permissions.
Set these server-side variables for Production in Vercel and redeploy:

- `TWILIO_ACCOUNT_SID`: the Account SID in Twilio Console.
- `TWILIO_API_KEY_SID`: the SID of a Twilio API key authorized to send messages.
- `TWILIO_API_KEY_SECRET`: the corresponding API key secret. Mark it Sensitive in Vercel.
- `TWILIO_MESSAGING_SERVICE_SID`: the service SID for the registered sender.
- `ORDER_NOTIFICATION_SMS_TO`: the opted-in staff number in E.164 format, including `+` and the country code.

SMS includes the booking ID, client name, and a short item summary. Admin → Orders shows
the full order. Twilio's message logs show delivery status. Checkout and email run
independently of SMS, and failed SMS requests are logged in Vercel.

De Ritz
