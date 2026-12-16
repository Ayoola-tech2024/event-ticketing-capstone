# Security Checklist

- **Secrets management:** `AUTH_SECRET` and `TICKET_SECRET` are loaded from environment variables (never hardcoded in source or committed to Git; `.env` is in `.gitignore`).
- **Separate signing keys:** Login tokens and QR ticket tokens use distinct secrets (`AUTH_SECRET` vs `TICKET_SECRET`).
- **No PII in QR codes:** QR ticket payloads contain only `{ ref, iat }`—never names, emails, or user IDs.
- **Constant-time signature verification:** `src/lib/ticketToken.js` uses `crypto.timingSafeEqual` on HMAC-SHA256 digests.
- **Atomic check-in & seat reservation:** Single-statement atomic `UPDATE` prevents overselling and simultaneous double check-in.
- **Security headers:** `Content-Security-Policy` (no inline scripts), `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer` applied via `src/http/securityHeaders.js`.
- **Rate limiting:** Login and check-in endpoints are protected by per-IP sliding-window rate limiting (`src/lib/rateLimit.js`).
- **Parameterized SQL:** All SQLite queries use bound parameters to prevent SQL injection.
