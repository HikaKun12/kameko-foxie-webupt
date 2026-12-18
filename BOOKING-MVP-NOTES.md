# Kameko Foxie Booking MVP

## Included in this build
- Public event schedule showing only slot status (no client identity).
- Event booking with automatically generated 30-minute slots.
- Private-session request with date, start time, duration, venue status, and venue notes.
- Booking receipt/reference ID displayed after successful submission.
- Admin event creation, event open/close, booking inbox, status updates, and payment-status tracking.
- Existing portfolio/content editor retained.

## Netlify setup
- Keep the existing `ADMIN_PASSWORD` environment variable configured in Netlify.
- Deploy the project to Netlify so Netlify Blobs can persist events and bookings.

## Important limitations before accepting real customers
This is the first functional MVP, not yet the production-ready release:
- Booking confirmation emails are not connected yet.
- Ticket PNG/PDF and QR verification are not connected yet.
- Netlify Blobs read-then-write checks are not an atomic slot lock. Two simultaneous submissions for the same slot can race. Before public launch, move event/booking writes to a transactional database (e.g. PostgreSQL/Supabase) with a unique constraint on event + date + start time, or implement an equivalent atomic reservation mechanism.
- Private-session overlap checking and admin rescheduling are not implemented yet.
- Admin authentication still follows the original password-per-request mechanism; it should be upgraded to a session-based approach before production.

Do not treat a submitted request as a confirmed booking. Admin must review and update its status.
