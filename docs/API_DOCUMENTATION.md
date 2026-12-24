# API documentation

Base URL: `http://localhost:31012/api/v1`. Interactive OpenAPI UI: `http://localhost:31012/api/docs`.

Success response:

```json
{ "success": true, "data": { "example": "value" } }
```

Error response:

```json
{
  "success": false,
  "error": { "code": "Unauthorized", "message": "Authentication required." },
  "timestamp": "2026-01-01T00:00:00.000Z",
  "path": "/api/v1/users/me"
}
```

## Authentication

```http
POST /api/v1/auth/signup
Content-Type: application/json

{"email":"person@example.com","password":"Long-Unique-Passphrase-42","displayName":"Sam"}
```

Signup/login return an access token and user summary. The refresh JWT is set only in an HttpOnly cookie; the response includes a separate CSRF cookie. Use the `accessToken` as `Authorization: Bearer <token>`.

```http
POST /api/v1/auth/refresh
Cookie: refresh_token=<browser-managed>; refresh_token_csrf=<browser-managed>
X-CSRF-Token: <value-of-refresh_token_csrf>
```

The server rotates the refresh cookie and returns a fresh access token. Logout-all additionally needs the current access bearer. Logout and logout-all clear both cookies.

## Users, roles, permissions, and sessions

| Method and path                | Access                                                   |
| ------------------------------ | -------------------------------------------------------- |
| `GET /users/me`                | Authenticated                                            |
| `PATCH /users/me`              | Authenticated; own profile only                          |
| `GET /users`                   | `ADMIN`                                                  |
| `GET /admin/users`             | `ADMIN`                                                  |
| `PATCH /admin/users/:id/roles` | `ADMIN`; replaces roles and revokes that user's sessions |
| `GET /roles`                   | `ADMIN` with `roles:manage`                              |
| `GET /permissions`             | `ADMIN` with `permissions:read`                          |
| `GET /sessions`                | Authenticated; own sessions                              |
| `DELETE /sessions/:sessionId`  | Authenticated; own session only                          |

## Projects

| Method and path              | Policy                                                  |
| ---------------------------- | ------------------------------------------------------- |
| `POST /projects`             | `projects:create`                                       |
| `GET /projects`              | Own/assigned projects; admin sees all                   |
| `GET /projects/:id`          | Admin or project owner/member                           |
| `PATCH /projects/:id`        | Admin; assigned manager; or owning user with permission |
| `DELETE /projects/:id`       | Admin or assigned manager with delete permission        |
| `POST /projects/:id/members` | Admin or owning manager with `projects:manage:team`     |

Project create body:

```json
{ "name": "Launch plan", "description": "Coordinate the first release." }
```

Profile update body:

```json
{ "displayName": "Sam Example" }
```

Unknown body fields are rejected. HTTP status conventions: `201` create, `200` reads/updates/actions, `400` validation, `401` unauthenticated/invalid credentials, `403` authorization denial, `404` missing resources, `409` duplicate email, and `429` throttling.
