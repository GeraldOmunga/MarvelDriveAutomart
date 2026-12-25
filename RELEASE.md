# MarvelDrive Automart release review

Release authorised by the owner. M-Pesa remains opt-in and requires independent provider validation. Verification seals appear on accounts only. Listing and photo approvals are internal publication controls. Agreements, invoices and receipts share a printable logo and text watermark. The existing Render service uses main, one instance, /var/data, npm run build, npm start, and /health. Automatic deploys are off. The recoverable source baseline is a2cc06dbac52bfe26bb2b09a78bf932e31394561. At first production startup with an existing database the application creates and integrity-checks a private SQLite copy on the mounted disk before schema updates. Confirm the snapshot log and arrange separate off-host backups.

## Implementation checklist

Status applies to the named capability only. Tests were local.

| Capability | Status | Scope and outstanding work |
|---|---|---|
| Preservation and SQLite | IMPLEMENTED AND TESTED | Additive schema, indexes, order history, stock and payment guards, repeatable startup and backup integrity. Test with a restricted staging copy before release. |
| Homepage and navigation | IMPLEMENTED AND TESTED | Both inventory views read SQLite. Retired sample orders and static vehicle detail pages. Local WebP imagery, enquiry links and empty states. Old sample URLs return 404. |
| Accounts and sessions | IMPLEMENTED AND TESTED | Registration, email challenge, reset, session invalidation, blocked accounts and separate staff sessions. MFA and delegated staff roles remain incomplete. |
| Vehicle listings and dealer tools | IMPLEMENTED AND TESTED | Seller submission, gallery processing, separate post and photo approval, owner withdrawal and moderation. No bulk import, dealer subscriptions or full edit cycle. |
| Search and personal lists | IMPLEMENTED — REQUIRES LIVE VERIFICATION | Filters, shareable search URLs, incremental display, saved and recent items, comparison of up to four cards. Homepage hearts use local browser storage separately. Saved searches, alerts and server pagination remain open. |
| Hire and sale requests | IMPLEMENTED AND TESTED | Server totals, request and confirmation guards, non-overlap, private invoices and agreements. Hire pricing uses daily rates. |
| Reservations and appointments | INCOMPLETE | Inspection, financing, test drive and trade-in enquiries route to staff. No slot assignment, expiry, deposit accounting, insurance validation or automated refunds. |
| Parts and products | INCOMPLETE | Quantity orders and stock checks at request and confirmation. Existing listings without stock need reconciliation. No consolidated cart, shipping calculator, returns or fulfilment integration. |
| Imports, mechanics, workshop and roadside | INCOMPLETE | Contact requests, preferred appointment time, source country, vehicle, budget, provider listings, quotes and emergency dial links. No live dispatch, geolocation, automated landed cost, shipment tracking or technician calendar. |
| Customer, fleet and administration | IMPLEMENTED AND TESTED | Orders, documents, service records, approvals, account blocking, cash records, audit and email queue. Direct bookings are historic. Marketplace requests appear in Orders. Full CRM, analytics and permissions are outstanding. |
| M-Pesa PayBill | IMPLEMENTED — REQUIRES CONFIGURATION | Opt-in STK initiation, callback metadata matching, status query, transaction lock, receipts and retry states for confirmed marketplace orders only. Mock HTTP tested. Live and Safaricom sandbox unverified. |
| Payment operations | INCOMPLETE | No reversal API, partial payment, split settlement, automated background reconciliation or subscriptions. Ambiguous checkouts stay locked for review. No automated recovery for missing receipts. |
| Email, Maps and WhatsApp | IMPLEMENTED — REQUIRES LIVE VERIFICATION | Existing Resend or SMTP, local mail tests, map link and WhatsApp deep links. No inbox, delivery or live message tests. |
| External services | BLOCKED BY EXTERNAL DEPENDENCY | No provider approval or working credentials verified for SMS, Google sign-in, tracking, exchange rates, object storage, delivery, monitoring, vehicle records or eTIMS. Adapters remain incomplete. |
| Privacy and commercial terms | INCOMPLETE | Added a privacy and marketplace notice. Obtain Kenyan legal review, retention schedule, seller agreements, data rights process, refund rules, fees, tax and payout decisions. Verify testimonial permissions, opening hours and external profiles. |
| SEO, performance and accessibility | INCOMPLETE | Canonicals, Open Graph titles, sitemap, robots, local media, focus and reduced motion. Public listing metadata, structured data, comprehensive accessibility audit, load testing and cross-browser validation remain open. |
| Deployment | IMPLEMENTED — REQUIRES LIVE VERIFICATION | Source and release instructions prepared. No deployment or production restore performed. |

## Release procedure

1. Keep one Node 24 instance with the existing persistent mount. Use a separate staging disk and sanitized data. Do not point staging at live storage. Disable outbound email and payment keys in staging until sandbox setup. Run npm run build, npm test and the Python checks below.
2. Before changing production, pause writes and snapshot the disk. With backup.mjs available in a trusted environment on the host, run `DB_PATH=/var/data/market.sqlite node backup.mjs /var/data/backups`. Copy the verified snapshot to encrypted off-host storage. Rehearse restoration in isolation. The same-disk copy alone is insufficient.
3. Inspect real inventory before rollout. A listing needs a nonblocked owner, an active post, post approval, and approval for every photo. Sale and hire vehicles also require a photo and positive price. An unreviewed catalogue will appear empty. Verify legacy stock, receipts, bookings and pending orders before opening writes.
4. Set MARVELDRIVE_ADMIN_EMAIL to an authorised verified mailbox. Configure RESEND_API_KEY from Resend for a verified marveldriveautomart.com sender and EMAIL_FROM as described in README.md. Alternatively use SMTP_PASS for the company mailbox with no Resend key. Sign in at /admin. Review Listings and Accounts separately. Use Orders for confirmed marketplace cash payments against a unique signed receipt. Never record a transfer as cash. Review failed mail in Email.
5. After business approval, staging acceptance and backup, merge the reviewed branch. In Render select marveldriveautomart, Manual Deploy, and the reviewed commit. Verify /health, /api/inventory, /sitemap.xml, sign-in, listing permissions, media and invoice access. Check database persistence on restart, monitor errors, and reopen writes only after reconciliation.
6. If needed, freeze writes and take a fresh snapshot. Use Render rollback to the baseline deployment. The old code exposes examples and permits seller-reported payments, so keep transactions offline. Preserve the upgraded database and its WAL files. If restoration is necessary, stop the app, restore a verified snapshot to a separate clean path, run PRAGMA integrity_check, reconcile post-snapshot transactions and move the restored database into place without stale WAL or SHM files. Validate before resuming. Do not discard newer records.

## Safaricom activation

Create a sandbox app in the Safaricom Daraja portal and enable M-Pesa Express. Configure MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET from the app, MPESA_SHORTCODE and MPESA_PASSKEY from the approved PayBill test profile, MPESA_CALLBACK_URL as an HTTPS staging origin ending in /api/daraja with no trailing slash, and MPESA_ENVIRONMENT=sandbox. Use an isolated non-Render process with a public HTTPS staging proxy. The integration appends a unique attempt ID to the callback path. On Render the sandbox mode is intentionally disabled to keep sandbox transactions out of production.

Verify current Safaricom API requirements, callback routing and business settlement authority before enabling. Test success, cancellation, timeout, duplicate callback, mismatched amount, lost response, retry, unavailable credentials and reconciliation against the provider statement. A callback alone cannot settle an order. Use Check M-Pesa on a pending order. For Review or Starting, reconcile manually with the provider and engineering before any retry. Never clear the lock solely because time passed.

Only after settlement, legal and finance sign-off, obtain production credentials through Daraja go-live and use the production shortcode, passkey, app keys and https://marveldriveautomart.com/api/daraja. Require MPESA_ENVIRONMENT=production and MPESA_LIVE_APPROVED=yes. Keep disabled until missing recovery and refund processes are resolved. No keys belong in the repository.

## Verification

- npm test covers the marketplace worker, fleet privacy, auth views, five mail tests, landing routes, moderation, competing inventory, hire boundaries and mocked Daraja matching and replay.
- Run python tests/accounts.py, python tests/portal.py and python tests/responsive.py with Playwright, Chromium at /usr/bin/chromium and aiosmtpd installed. The scripts use local databases and isolated mail. No genuine charges or customer messages were generated.
- Local SQLite backup passed integrity verification. A production restore and off-host backup schedule remain unverified.
- All listed automated suites passed locally. The responsive run checked images and horizontal overflow on 12 routes at 320, 375, 390, 414, 768, 1024 and 1440 CSS pixels. This does not establish WCAG compliance or visual correctness on all devices.
- Uncompressed marketplace HTML measured 1,489,959 bytes on the existing public route and 107,688 bytes in the final local build. Media now loads separately. This measures HTML size only. No Core Web Vitals or throughput claims were tested.
