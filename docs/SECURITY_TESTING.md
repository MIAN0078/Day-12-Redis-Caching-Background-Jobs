# Security Testing

Security tests use real PostgreSQL-backed HTTP integration where appropriate.

Coverage includes:

- 401 unauthenticated access
- 403 unauthorized role/access attempts
- 200 authorized access
- Cross-user project denial
- Role-injection and mass-assignment rejection
- Invalid UUID rejection
- Password and refresh-token secret redaction
- Refresh replay detection
- Login throttling
- Unauthorized CORS origins
- Session revocation

Run:

```powershell
npm test
npm run test:e2e
npm run lint
npm run typecheck
npm run build
npx prisma validate
```
