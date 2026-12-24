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
marketplace. The new homepage's displayed cars, team profiles, estimates and
testimonials are illustrative pending verification. Enquiry endpoints use the
existing persistent SQLite disk, calculate indicative amounts server-side, and
send notification to the existing company mailbox if email is available. They
never initiate payment or mark any request paid. The ID/reference field is not
transmitted or persisted. Requests are in the landing_requests table. Homepage
assets reference the supplied public Base44 media URLs.
