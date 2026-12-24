# Day 10 project audit

## Scope

This audit records the security and quality controls implemented in this educational API. It does not claim independent penetration testing, production certification, or checks that have not actually run.

## Controls implemented

- **Authentication:** Argon2id passwords; generic login failures; short-lived access JWT; separate access/refresh secrets; server-side hashed refresh-token session records.
- **Refresh sessions:** transactional rotation, token-generation links, reuse detection, family revocation, per-session revocation, logout, and logout-all.
- **CSRF/cookies:** configurable HttpOnly refresh cookie attributes; signed double-submit CSRF cookie/header proof; default SameSite Strict.
- **Authorization:** seeded roles and permissions, JWT/role/permission guards, no client role assignment, project owner/member enforcement.
- **Application hardening:** DTO whitelist and rejection of unknown fields, auth throttles, Helmet, configured CORS, centralized response/error shapes, production Secure-cookie validation.
- **Persistence:** UUID keys, foreign keys, unique constraints, indexes, timestamps, and a repeatable seed with no default production administrator.
- **Database runtime:** Prisma Client uses the official PostgreSQL driver adapter; the checked-in Prisma CLI and client are pinned to the same patched 7.x release line.
- **Data minimization:** no password hashes or refresh-token digests in API projections.

## Verification results

| Check                       | Result                                                      |
| --------------------------- | ----------------------------------------------------------- |
| Prisma schema               | `npx prisma validate` — passed                              |
| Migration and seed          | Applied/up-to-date; repeatable seed completed               |
| Build                       | `npm run build` — passed; emitted runnable `dist/main.js`   |
| Typecheck                   | `npm run typecheck` — passed                                |
| Lint                        | `npm run lint` — passed                                     |
| Unit tests                  | `npm test` — 4 suites, 9 tests passed                       |
| PostgreSQL HTTP integration | `npm run test:e2e` — 1 suite, 8 tests passed                |
| Coverage                    | 9 tests passed; 11.68% lines across all source files        |
| Live API                    | Built API returned 401 for protected profile; Helmet active |
| Swagger                     | `/api/docs` and `/api/docs-json` returned HTTP 200          |
| Production dependency audit | `npm audit --omit=dev` — 0 vulnerabilities                  |

The full development dependency tree still reports three moderate advisories; production dependencies report none. PostgreSQL-backed checks require the local Compose service, migrations, and seed data.

## Limitations for production

This is a teaching foundation, not a drop-in production identity platform. It lacks account verification, password recovery, MFA, centralized audit events, distributed rate-limit storage, managed-key rotation, and deployment-specific CSRF/origin policy review. The in-memory throttle is single-instance only. No penetration test or external security review is represented here.
