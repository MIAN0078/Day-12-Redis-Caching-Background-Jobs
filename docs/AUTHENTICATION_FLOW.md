# Authentication flow

## Signup and login

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as AuthController
  participant S as AuthService
  participant DB as PostgreSQL
  B->>A: POST signup/login (email, password)
  A->>S: validate DTO and credentials
  S->>DB: create USER + user role, or load account
  S->>S: Argon2id verify/hash; mint access + refresh JWTs
  S->>DB: persist refresh JWT digest and session family
  A-->>B: access token JSON + HttpOnly refresh cookie + CSRF cookie
```

Signup normalizes email and creates the user plus `USER` role association in one transaction. Login uses one generic response for unknown, inactive, or incorrect-password accounts. Passwords are Argon2id hashes and are never logged or returned.

## Protected request

1. Send `Authorization: Bearer <access-token>`.
2. Passport verifies the signature and expiry using `JWT_ACCESS_SECRET`.
3. The strategy verifies a live current refresh-session record exists for `sid` and `sub`; revoked sessions invalidate access tokens immediately.
4. `RolesGuard` and/or `PermissionsGuard` apply route metadata.
5. Services enforce resource-specific project ownership/membership.

## Error behavior

Authentication failures use HTTP 401 and safe messages. Authenticated requests failing role, permission, or resource policy return HTTP 403. Validation errors are HTTP 400. Error bodies use the centralized error envelope.
