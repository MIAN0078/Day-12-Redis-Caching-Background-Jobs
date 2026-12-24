# Architecture

## Request and dependency flow

```mermaid
flowchart LR
  Client -->|HTTP /api/v1| Controller
  Controller --> Guards
  Guards --> Passport[JWT strategy]
  Passport --> SessionRepository
  Controller --> Service
  Service --> Repository
  Repository --> PrismaService
  PrismaService --> PostgreSQL
  Service --> Envelope[Response interceptor]
  Guards --> Errors[Exception filter]
```

Controllers translate HTTP input into DTOs and call services. Services enforce workflow and resource policy. Repositories encapsulate Prisma queries and transactions. `PrismaService` is a global DI provider; feature modules otherwise import only the modules/providers they need. The auth module imports users and sessions; users does not depend on auth, avoiding a circular dependency.

## Feature modules

| Module         | Responsibility                                                                           |
| -------------- | ---------------------------------------------------------------------------------------- |
| `auth/`        | Signup/login, token issuance and rotation, CSRF, auth controllers, Passport JWT strategy |
| `users/`       | User repository, profile service/routes, administrator user list                         |
| `roles/`       | Role catalog endpoint and repository                                                     |
| `permissions/` | Permission catalog endpoint and repository                                               |
| `sessions/`    | Refresh-token-session repository, session inspection and revocation                      |
| `projects/`    | Project/member persistence, authorization and routes                                     |
| `common/`      | Environment validation, decorators, guards, bootstrap, response envelope, error filter   |
| `prisma/`      | Prisma client lifecycle                                                                  |

## HTTP pipeline

`configureApi` applies Helmet, cookie parsing, URI versioning, `/api` global prefix, CORS allow-list with credentials, and strict DTO validation (`whitelist`, `forbidNonWhitelisted`, `transform`). Global providers wrap successful responses in `{ "success": true, "data": ... }` and normalize exceptions to `{ "success": false, "error": ..., "timestamp": ..., "path": ... }`.

Swagger is generated from controller and DTO metadata at `/api/docs`. Bearer authentication is documented for access-token-protected routes.

## Security boundaries

- Signup's DTO has no role field; the repository transaction assigns the seeded `USER` role.
- Access JWTs are verified with a distinct key, expire quickly, and are rejected if their server-side session family has been revoked.
- Refresh-token hashes and rotation links are persisted; plaintext tokens are not stored.
- Guards enforce route-level roles/permissions. Project service policy additionally checks owner or explicit project membership.
- API response selectors never return password hashes or token digests.
# Day 12 Redis and Job Architecture

```text
HTTP clients
  -> NestJS JWT/RBAC
  -> Projects -> Prisma -> PostgreSQL
             -> Redis cache-aside
  -> Notifications -> BullMQ -> Redis
                   -> Worker -> Development email adapter
                   -> Prisma -> PostgreSQL
```

Redis caches authorization-isolated project lists. BullMQ stores queue state and retries. PostgreSQL stores notification ownership and status.
