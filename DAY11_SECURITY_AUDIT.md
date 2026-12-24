# Day 11 Security Audit

## Summary

Day 11 hardens the existing Day 10 NestJS API without rebuilding it. The audit covers OWASP API Security Top 10 areas, authorization, input/output controls, rate limiting, sessions, CORS, secrets, and infrastructure.

## Security findings

| Finding ID | Severity | Status | Area |
|---|---|---|---|
| SEC-001 | High | Mitigated | Known placeholder JWT secrets |
| SEC-002 | Medium | Mitigated | Cross-origin CORS callback |
| SEC-003 | Medium | Mitigated | Brute-force login abuse |
| SEC-004 | Medium | Mitigated | Stale role claims after role changes |
| SEC-005 | Low | Documented | Pagination absent on project/user lists |

SEC-001 was verified by environment validation and placeholder rejection. JWT access and refresh secrets must be replaced in `.env`. SEC-002 was verified through CORS origin handling and e2e coverage. SEC-003 uses throttling plus temporary login lockout. SEC-004 rehydrates roles and permissions from PostgreSQL for each access-token request. SEC-005 is a resource-consumption consideration; fixed server-side ordering and future pagination should be applied if list volumes grow.

## Verification

Actual verification completed in this workspace:

- `npm test`: 5 suites passed, 12 tests passed.
- `npm run test:e2e`: 1 suite passed, 11 PostgreSQL-backed HTTP tests passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `npx prisma validate`: passed.
- `npx prisma migrate deploy`: initial migration applied successfully.
- `npm run db:seed`: passed.
- `docker compose up -d postgres`: container started and reported healthy on host port `55441`.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Live API: port `31011` started; unauthenticated `GET /api/v1/users/me` returned `401`; Swagger UI and Swagger JSON were reachable with HTTP `200`.
- Live CORS: a request with `Origin: https://attacker.example` received `401`/no `Access-Control-Allow-Origin` header, confirming rejection by the allowlist.

## Files changed

- Environment startup validation
- Helmet and CORS bootstrap
- JWT strategy
- Authentication login lockout
- UUID route validation
- Administrator throttling
- Compose port and database name
- Security documentation and tests

## Dependency audit

Run `npm audit --omit=dev`; attach the actual result after verification.

## Remaining risks

- In-memory login lockouts reset on restart and are process-local.
- Distributed deployments require Redis-backed throttling and lockout storage.
- No file-upload surface exists, so no upload controls are required today.
- Operational alerting, WAF controls, MFA, password reset, and account recovery remain outside this exercise.
