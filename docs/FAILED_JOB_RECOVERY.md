# Failed Job Recovery

ADMINs can inspect failed jobs:

```http
GET /api/v1/admin/jobs/failed
```

The response excludes recipient email, subject, body, and arbitrary payload details.

Retry:

```http
POST /api/v1/admin/jobs/<job-id>/retry
```

Retry is restricted to failed notification jobs and is protected against replay by idempotency-key persistence.
