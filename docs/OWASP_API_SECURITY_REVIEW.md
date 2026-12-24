# OWASP API Security Review

| API risk | Relevant finding | Verification |
|---|---|---|
| BOLA | Project reads, writes, deletes, and membership changes verify owner/member/admin state. | Cross-user project integration test. |
| Broken authentication | Argon2id passwords, short access tokens, hashed refresh tokens, rotation, replay revocation, and login failure limits are used. | Login, replay, logout, and invalid-token tests. |
| Broken object property authorization | Signup/profile/project DTOs reject unknown fields and role/owner fields cannot be supplied. | Whitelist validation tests. |
| Resource consumption | Nest throttling limits requests; JWT and string lengths, UUID params, and cookie settings are bounded. | 429 rate-limit test and oversized/invalid input tests. |
| Broken function-level authorization | ADMIN/permission/role guards protect administrative and team operations. | Unauthenticated 401 and non-admin 403 tests. |
| Misconfiguration | Placeholder secrets, insecure production cookies, CORS origins, Helmet/CSP, and numeric limits are validated. | Startup unit tests and CORS e2e test. |
| Inventory management | Swagger is versioned and health endpoints; all routes use URI versioning. | Swagger HTTP check. |
| Unsafe API consumption | No outbound third-party API integration exists. Prisma is parameterized and environment data is validated. | Code review and database integration tests. |
