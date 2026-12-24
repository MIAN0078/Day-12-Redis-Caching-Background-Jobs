# Security best practices

## Implemented controls

- Argon2id for passwords; generic credential errors and public user projections.
- Independent access and refresh signing secrets; JWT signature and expiry validation.
- Refresh-token digest storage, atomic rotation, replay detection, session-family revocation.
- HttpOnly refresh cookie and signed CSRF double-submit check for cookie-authenticated mutations.
- Signup role assignment on the server; role/permission claims are never accepted from request bodies.
- Route-level role/permission guards and owner/member checks for project resources.
- Strict DTO validation, unknown-field rejection, email normalization, and bounded password/display/project input.
- Helmet, configured CORS allow-list, auth endpoint throttling, and production enforcement of Secure cookies.
- Generic API errors and no token/password logging.

## Deployment checklist

1. Use TLS end-to-end and set `REFRESH_COOKIE_SECURE=true`; select `SameSite` deliberately.
2. Generate independent random JWT secrets and rotate them using a planned session invalidation strategy.
3. Set only trusted frontend origins in `CORS_ORIGINS`; never use wildcard origins with credentials.
4. Restrict PostgreSQL network access, use non-development credentials, backups, least-privilege DB roles, and managed secrets.
5. Configure reverse-proxy trust only when the proxy is controlled (`TRUST_PROXY=true`).
6. Add monitoring, alerting, retention policies, dependency scanning, and security-event auditing before production.
7. Decide how user deactivation, password changes, signing-key rotation, and incident response revoke sessions.

## Known hardening opportunities

The example does not implement email ownership verification, password recovery, MFA, a central audit log, IP/device risk scoring, or a distributed rate-limit store. The built-in in-memory throttler is suitable for a single educational instance; use a shared store for multiple replicas.
