# MarvelDriveAutomart
Render runs Node 24. Build with npm run build and launch with npm start. This catalogue uses in-memory sample data. Account actions continue on the hosted marketplace.
## Automotive photography (Unsplash)
- camaro https://images.unsplash.com/photo-1492144534655-ae79c964c9d7
- ferrari https://images.unsplash.com/photo-1503736334956-4c8f8e92946d
- mustang https://images.unsplash.com/photo-1494976388531-d1058494cdd8
- m4 https://images.unsplash.com/photo-1617531653332-bd46c24f2068
- fiat https://images.unsplash.com/photo-1549317661-bd32c8ce0db2
- porsche https://images.unsplash.com/photo-1503376780353-7e6692767b70


## Public homepage
The Base44-inspired homepage is served at /; the existing authenticated
marketplace (accounts, inventory, orders, quotes, fleet, service records)
continues at /marketplace and /api. Legacy hash links redirect to the
marketplace. The new homepage's displayed cars and estimates are illustrative pending verification. Customer testimonials have been confirmed by the site owner. Enquiry endpoints use the
existing persistent SQLite disk, calculate indicative amounts server-side, and
send notification to the existing company mailbox if email is available. They
never initiate payment or mark any request paid. The ID/reference field is not
transmitted or persisted. Requests are in the landing_requests table. Homepage vehicle assets reference the supplied public Base44 media URLs. The hero and team portraits are served locally; the team names and roles are provided by MarvelDrive.

## Production email (Resend)
Set `RESEND_API_KEY` as a secret on the MarvelDrive Render web service and
`EMAIL_FROM` to `MarvelDrive Automart <noreply@marveldriveautomart.com>`.
Use a sending-access key restricted to the verified `marveldriveautomart.com`
domain. Do not reuse or disclose Estanovah's API key. The sender defaults to
the same verified root domain; `info@marveldriveautomart.com` remains the
reply-to and public-enquiry recipient. SMTP is used only if no Resend key is
configured (the existing SMTP_PASS can remain). Resend rejections never fall
back to SMTP. A provider-accepted email is not proof of inbox delivery.

Account verification, recovery, and stored website booking/enquiry alerts
use the same transport. Real authenticated marketplace orders notify the
seller of a new request, the buyer of quotes,
both parties on confirmation and recorded payment, and the other party on cancellation.
Illustrative sample orders do not send notifications. Public booking
requests remain pending review; they do not confirm a booking or collect
payment. Payment status reported by a seller is not an independently
verified transfer. Notification failures do not roll back stored requests
or orders. Confirmation and payment emails use a persistent per-recipient queue.
The server tries six times, then an administrator can retry from Email.
Other alerts remain best-effort.

## Administration
Set MARVELDRIVE_ADMIN_EMAIL on the service to the authorised account email.
An unset value disables admin access. Account types do not grant privileges.
The owner signs in at /admin with the assigned account. The dashboard uses /admin/api and a separate session from the marketplace. Approval of a listing, its
individual photos and the seller account are separate decisions. A change
of account type clears that account's verification. Suspending a user ends
their sessions and hides their listings until access is restored.

Direct bookings appear in Bookings. Confirmation creates the invoice and,
for hire, a printable agreement for signature. Record only actual full
payments. A customer can sign in with the booking email to see documents
under Orders. For marketplace orders, the seller confirms and records
payment. Email contains private sign-in links. No transfer is initiated.
Run python tests/portal.py after node build.mjs to exercise the portal with
local test data, Chromium and Playwright.

Run `npm run test:mail` to test the mail transport and marketplace
notification flows with simulated Resend responses and an isolated in-memory
database. This suite never sends real emails.
