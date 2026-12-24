# Output Security

Services and Prisma repositories use explicit projection fields. Password hashes and refresh-token digests are never returned by auth, user, project, or session responses.

User serializers expose id, email, display name, active status, assigned role names, permissions, and timestamps only where authorized. Project serializers expose project fields and minimal member identity/display-name fields. Session serializers expose session identifiers and lifecycle timestamps, not refresh-token digests.
