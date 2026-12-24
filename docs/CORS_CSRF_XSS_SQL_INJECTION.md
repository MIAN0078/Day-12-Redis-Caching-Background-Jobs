# CORS, CSRF, XSS, and SQL Injection

## CORS

`CORS_ORIGINS` is an explicit comma-separated allowlist. Credentials are enabled only for listed origins. Production startup rejects an empty origin allowlist. Wildcard origins are not used with credentials.

## CSRF

Cookie-authenticated refresh and logout operations require an `X-CSRF-Token` value matching the non-HttpOnly double-submit cookie. Refresh cookies use `HttpOnly`, configurable `SameSite`, and secure cookies in production. Bearer-token APIs are not protected by cookies and should not rely on CORS alone.

## XSS

Stored XSS is malicious content persisted and later rendered. Reflected XSS returns attacker-controlled content immediately in a response. CSRF makes a browser perform an unwanted authenticated request. Input validation does not make rendering safe; clients must escape HTML and use a restrictive CSP.

## SQL injection

Prisma repositories use parameterized query APIs. Raw SQL is not used. User strings are passed as Prisma values, not concatenated SQL.
