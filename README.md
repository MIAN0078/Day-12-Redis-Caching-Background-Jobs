# Day 12 - Redis Caching and BullMQ Background Jobs

A professional NestJS 11 backend that preserves the Day 11 JWT/RBAC foundation and adds authorization-scoped Redis caching, BullMQ notification processing, Prisma persistence, Docker services, Swagger, and failed-job recovery.

## Stack

- NestJS 11 / strict TypeScript
- PostgreSQL 16 / Prisma 7
- Redis 7 / ioredis
- BullMQ
- JWT, RBAC, Helmet, CORS, throttling
- Jest / Supertest
- Docker Compose

## Ports

| Service | Host port |
|---|---:|
| API | 31012 |
| PostgreSQL | 55442 |
| Redis | 56382 |

## Start

```powershell
copy .env.example .env
npm install
npx prisma generate
docker compose up -d postgres redis
npx prisma migrate deploy
npm run db:seed
npm run start:dev
```

Swagger: `http://localhost:31012/api/docs`
API: `http://localhost:31012/api/v1`

## Core endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/projects` | Authorization-scoped cached project list |
| POST | `/api/v1/notifications` | Enqueue a notification |
| GET | `/api/v1/notifications/jobs/:jobId` | Read owned job status |
| GET | `/api/v1/admin/jobs/failed` | List failed jobs (ADMIN) |
| POST | `/api/v1/admin/jobs/:jobId/retry` | Retry a failed job (ADMIN) |

Create or mutate project records invalidates all project-list cache keys. Project cache keys are isolated by `admin` or `user:<userId>`.

## Notification example

```http
POST /api/v1/notifications
Authorization: Bearer <access-token>
Content-Type: application/json

{
  "recipientEmail": "student@example.test",
  "subject": "Project update",
  "body": "Your project was updated.",
  "idempotencyKey": "project-42-update-20261224"
}
```

The development email adapter explicitly reports `SIMULATED` delivery; it does not claim real email delivery. Configure a real provider in production before enabling external delivery.

## Verification

```powershell
npm run build
npm run lint
npm run typecheck
npm test
npm run test:e2e
npx prisma validate
docker compose ps
docker compose exec redis redis-cli ping
docker compose exec postgres pg_isready -U day12 -d day12_redis
npm audit --omit=dev
```

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Redis caching](./docs/REDIS_CACHING.md)
- [Cache invalidation](./docs/CACHE_INVALIDATION.md)
- [BullMQ architecture](./docs/BULLMQ_ARCHITECTURE.md)
- [Background jobs](./docs/BACKGROUND_JOBS.md)
- [Retry and backoff](./docs/RETRY_AND_BACKOFF.md)
- [Failed job recovery](./docs/FAILED_JOB_RECOVERY.md)
- [RabbitMQ concepts](./docs/RABBITMQ_CONCEPTS.md)
- [Queue vs synchronous HTTP](./docs/QUEUE_VS_SYNCHRONOUS_HTTP.md)
- [API documentation](./docs/API_DOCUMENTATION.md)
- [Testing guide](./docs/TESTING_GUIDE.md)

