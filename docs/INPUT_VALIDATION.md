# Input Validation

All request DTOs use `ValidationPipe` with:

- `whitelist: true`
- `forbidNonWhitelisted: true`
- `transform: true`
- implicit conversion disabled

Strings have length bounds, password rules require complexity, emails are limited to 320 characters, project names/descriptions have explicit limits, role assignments use an allowlist, and path identifiers use `ParseUUIDPipe`.

Updates pass only explicit fields to repositories. Prisma create/update operations do not receive raw request bodies. Role, ownerId, userId, permission, passwordHash, and refresh-token fields cannot be mass-assigned by public DTOs.
