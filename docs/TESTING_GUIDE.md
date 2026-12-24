# Testing guide

## Commands

```powershell
npm test
npm run test:watch
npm run test:cov
docker compose up -d postgres
npm run db:migrate
npm run db:seed
npm run test:e2e
```

Unit specs are colocated under `src/`; they cover CSRF signatures, role/permission guards, project ownership, and assigned-manager access. `test/auth-rbac.e2e-spec.ts` starts a Nest application and talks to a real PostgreSQL database over HTTP. It covers signup, duplicate email, generic login failure, access expiry, unauthenticated and unauthorized requests, admin access, refresh rotation/reuse, CSRF, logout, logout-all, manager permissions, project ownership, and signup role-injection rejection.

The integration test creates only records with the `day10-e2e-` email prefix and removes them in teardown. Use the disposable Day 12 local database on port `55442`; do not point the suite at production data. Migrations and roles/permissions must be applied before execution.

## Authorization outcomes

- Missing/expired/invalid bearer token: `401`.
- Valid USER calling an ADMIN-only endpoint: `403`.
- Valid ADMIN calling an ADMIN-only endpoint: `200`.
- Non-owner/non-member reading a private project: `403`.
- User-provided role field on signup: `400`.

The e2e suite uses local development secrets and an isolated local database. Never reuse those values in deployments.
