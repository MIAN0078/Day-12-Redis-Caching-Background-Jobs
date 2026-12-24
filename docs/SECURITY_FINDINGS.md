# Security Findings

## SEC-001 — Placeholder JWT secrets

- **Severity:** High
- **Affected:** JWT startup and authentication
- **Root cause:** Example secrets and weak production validation can be deployed unchanged.
- **Exploitation:** An attacker who knows a deployed placeholder may forge access or refresh tokens.
- **Fix:** Reject placeholder secrets and require at least 32 characters, independent access/refresh secrets, secure production cookies, and explicit CORS origins.
- **Verification:** Environment unit tests reject placeholders and invalid production settings.

## SEC-002 — CORS allow-all or misconfiguration

- **Severity:** Medium
- **Affected:** All browser-facing endpoints
- **Root cause:** An unrestricted origin policy would permit unauthorized browser origins.
- **Fix:** CORS is an explicit allowlist and never uses wildcard origins with credentials.
- **Verification:** Integration test rejects an attacker origin and checks no allow-origin response header.

## SEC-003 — Login abuse

- **Severity:** Medium
- **Affected:** `/api/v1/auth/login`
- **Root cause:** Password verification without failed-login controls enables brute-force and credential spraying.
- **Fix:** Global throttling, configurable repeated-failure lockout, generic login errors, and Argon2id verification.
- **Verification:** Repeated wrong-password requests return 429 and lockout behavior is unit/integration-tested.

## SEC-004 — Stale role claims

- **Severity:** Medium
- **Affected:** Bearer-authenticated endpoints
- **Root cause:** Signed role/permission claims can remain usable until access-token expiry after database role changes.
- **Fix:** Rehydrate active user roles and permissions from PostgreSQL on access-token validation.
- **Verification:** Role reassignment revokes active sessions and subsequent requests return 401/403.
