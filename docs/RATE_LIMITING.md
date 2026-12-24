# Rate Limiting

Sensitive endpoints use `@nestjs/throttler`:

| Endpoint | Limit |
|---|---|
| Signup | 20 requests per 60 seconds |
| Login | 10 requests per 60 seconds |
| Refresh | 20 requests per 60 seconds |
| Admin role assignment | 5 requests per 60 seconds |
| Default protected routes | Configurable global limit |

Configuration:

- `THROTTLE_TTL_MS`
- `THROTTLE_LIMIT`
- `LOGIN_MAX_FAILURES`
- `LOGIN_LOCKOUT_SECONDS`

429 responses indicate that the client should wait and retry. Lockout is temporary and is cleared after successful login or lockout expiry. Distributed production deployments should use Redis-backed throttling and shared lockout state.
