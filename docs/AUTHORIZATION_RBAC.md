# Authorization and RBAC

## Role-to-permission matrix

| Permission             | ADMIN | MANAGER | USER |
| ---------------------- | :---: | :-----: | :--: |
| `users:manage`         |  Yes  |    —    |  —   |
| `roles:manage`         |  Yes  |    —    |  —   |
| `permissions:read`     |  Yes  |    —    |  —   |
| `projects:create`      |  Yes  |   Yes   |  —   |
| `projects:read:any`    |  Yes  |  Yes*   |  —   |
| `projects:update:any`  |  Yes  |  Yes*   |  —   |
| `projects:delete:any`  |  Yes  |  Yes*   |  —   |
| `projects:read:own`    |  Yes  |    —    | Yes* |
| `projects:update:own`  |  Yes  |    —    | Yes* |
| `projects:manage:team` |  Yes  |  Yes**  |  —   |

`*` "Any" does not override resource checks: managers are limited to owned or explicitly assigned projects; users are limited to owned or assigned projects. `**` A manager may change membership only for a project they own. Administrator access is system-wide.

## Enforcement

- `@Roles('ADMIN')` plus `RolesGuard` restricts administration and role/permission catalogs.
- `@Permissions('projects:create')` plus `PermissionsGuard` protects project creation and team assignment.
- `@Roles()` and `@Permissions()` metadata are evaluated against server-issued claims; client-provided role fields are rejected.
- `ProjectsService` checks permissions and the project owner/member relation before reading, updating, deleting, or assigning a member.
- The project owner is also inserted as a project member atomically at creation.
- `PATCH /admin/users/:id/roles` is administrator-only, accepts only the system role names, and revokes the target user's sessions in the same transaction. The last administrator cannot be removed.

## Creating a custom permission exercise

Add a permission via a migration or seed definition, grant it to a role in `RolePermission`, include it in the access-token permission claims, and test the route for denied and allowed requests. Do not expose role assignment to untrusted clients.

## Resource policy

| Action         | ADMIN       | MANAGER            | USER               |
| -------------- | ----------- | ------------------ | ------------------ |
| Read project   | Any project | Owned or assigned  | Owned or assigned  |
| Update project | Any project | Owned or assigned  | Owned project only |
| Delete project | Any project | Owned or assigned  | Denied             |
| Add member     | Any project | Owned project only | Denied             |
