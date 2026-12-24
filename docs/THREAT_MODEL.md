# Threat Model

## Assets

- Password hashes and user account data
- JWT signing secrets and refresh tokens
- User sessions and private project resources
- Administrator role and permission assignments
- PostgreSQL project and membership data

## Trust boundaries

- Public internet to API
- API process to PostgreSQL
- Browser to HttpOnly cookie and bearer-token storage
- Administrator identity to role-management operations
- Build and deployment environment to runtime secrets

## Threat actors

- Anonymous credential attackers
- Authenticated users attempting cross-user access
- Stolen-token holders
- Malicious or compromised browser origins
- Dependency or deployment compromise

## Attack surfaces

- Authentication, refresh, logout, profile, user administration, sessions, projects, Swagger, CORS, and database configuration.

## Major threats and mitigations

| Threat | Mitigation | Residual risk |
|---|---|---|
| BOLA/IDOR | Ownership/membership checks and UUID validation | Logic defects or future endpoint additions |
| Password guessing | Argon2id, throttling, temporary lockout | Distributed attacks require shared rate-limit storage |
| Refresh replay | SHA-256 digest, rotation, replay-family revocation | Stolen browser cookies remain valid until expiry/revocation |
| Privilege escalation | Server-side role assignment and current role rehydration | Compromised administrator credentials |
| Mass assignment | Whitelist DTO validation and explicit Prisma fields | Future developers may bypass DTOs |
| CORS/CSRF abuse | Origin allowlist, credentials restriction, CSRF double-submit cookie | Misconfigured deployment origin |
| Data exposure | Explicit serializers and repository selects | Logging and future output fields |
| Secret compromise | Startup validation and ignored `.env` | Secret rotation and vault operations |

## Residual risks

The API uses process-local brute-force state. Production should use centralized throttling/lockout storage, monitoring, MFA, breach password checks, secret-manager rotation, backups, and audit events.
