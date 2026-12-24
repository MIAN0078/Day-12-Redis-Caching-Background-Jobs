# Background Jobs

## Notification lifecycle

1. Validate DTO.
2. JWT-authenticate the caller.
3. Persist a QUEUED notification.
4. Enqueue with a stable job ID.
5. Return immediately.
6. Worker sets PROCESSING.
7. Development adapter returns SIMULATED.
8. Worker sets COMPLETED and `deliveryStatus=SIMULATED`.

## Status endpoint

```http
GET /api/v1/notifications/jobs/<job-id>
Authorization: Bearer <access-token>
```

The endpoint validates notification ownership.
