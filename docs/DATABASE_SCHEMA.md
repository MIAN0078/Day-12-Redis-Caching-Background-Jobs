# Database schema

All primary identifiers are UUIDs. `createdAt` timestamps default to the database clock; mutable entities use Prisma's `@updatedAt`. Foreign keys use restrictive deletion for project owners and cascading cleanup for memberships, roles, and user sessions.

```mermaid
erDiagram
  User ||--o{ UserRole : assigned
  Role ||--o{ UserRole : includes
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : describes
  User ||--o{ RefreshTokenSession : owns
  User ||--o{ Project : owns
  Project ||--o{ ProjectMember : contains
  User ||--o{ ProjectMember : joins
  RefreshTokenSession |o--o| RefreshTokenSession : rotates_to
```

| Model                 | Purpose and constraints                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `User`                | Unique normalized email, Argon2id password hash, active flag, profile and timestamps                                              |
| `Role`                | Unique `ADMIN`, `MANAGER`, or `USER` name                                                                                         |
| `Permission`          | Unique permission string                                                                                                          |
| `UserRole`            | Composite primary key `(userId, roleId)` prevents duplicate grants                                                                |
| `RolePermission`      | Composite primary key `(roleId, permissionId)` prevents duplicate grants                                                          |
| `RefreshTokenSession` | One row per refresh-token generation; token digest unique, expiry/revocation/reuse timestamps, family UUID, self-FK rotation link |
| `Project`             | Owner FK, name/description, timestamps; owner+creation index                                                                      |
| `ProjectMember`       | Composite primary key `(projectId, userId)`; reverse membership index                                                             |

`RefreshTokenSession.sessionId` groups token generations for one device/session family; `id` is the JWT `jti`. Every refresh row is linked to a user and has its own expiration. Rotation and logout use transactions or atomic bulk updates.

## Migration and seed

`prisma/migrations/` contains the checked-in PostgreSQL migration. `npm run db:migrate` applies migrations in deployment environments. `npm run db:seed` repeatably upserts roles and permissions and optionally grants the first administrator role from explicitly supplied bootstrap environment variables.
