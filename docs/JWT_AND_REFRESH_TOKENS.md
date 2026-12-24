# JWT and refresh tokens

## Token policy

| Token   | Transport                                   | Default lifetime | Persistence                                |
| ------- | ------------------------------------------- | ---------------: | ------------------------------------------ |
| Access  | JSON response; `Authorization: Bearer`      |       15 minutes | Not persisted                              |
| Refresh | `HttpOnly` cookie, scoped to `/api/v1/auth` |           7 days | SHA-256 digest in `refresh_token_sessions` |
| CSRF    | Non-HttpOnly cookie + `X-CSRF-Token` header | Refresh lifetime | Signed nonce; no server row                |

`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are distinct. Both are required to be at least 32 characters; keep them in a secret manager in production. The refresh digest is a one-way SHA-256 hash because refresh tokens are high-entropy signed values, not human passwords.

## Rotation and replay response

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant D as Database
  C->>A: POST /auth/refresh + refresh cookie + CSRF header
  A->>A: verify refresh signature, expiry, CSRF proof
  A->>D: load jti row and compare token digest
  alt active current token
    A->>D: transactionally insert next token and link prior token
    A-->>C: new access token + replacement cookies
  else replaced/revoked token presented
    A->>D: revoke all active tokens for the session family
    A-->>C: 401; session revoked
  end
```

Each rotation stores a new token record and links the old record to it in a database transaction. Concurrent use cannot successfully rotate the same row twice; the losing request triggers family revocation. A validly signed token whose stored digest does not match is also treated as reuse. Reusing an old token revokes all refresh records in that family, and access JWTs become invalid because the strategy checks for an active current session on every request.

## Logout and CSRF

Refresh, logout when a refresh cookie is present, and logout-all require the matching signed CSRF cookie and `X-CSRF-Token` header. The refresh cookie is HttpOnly. Default `SameSite=Strict` is an additional browser defense, not a substitute for application-level CSRF validation. If using `SameSite=None`, enable Secure cookies and HTTPS; review origin controls and CORS for the exact frontend deployment.

Logout revokes the presented token family. Logout-all revokes every user session. `DELETE /sessions/:sessionId` revokes a specific session owned by the authenticated account.
