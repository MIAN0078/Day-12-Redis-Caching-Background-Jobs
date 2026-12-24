# BullMQ Architecture

```text
HTTP POST -> Queue Producer -> Redis Queue
                                |
                          Notification Worker
                                |
                         Email Adapter
                                |
                         Prisma Status
```

BullMQ uses Redis-backed waiting, active, completed, and failed job states. The producer is HTTP-fast; the worker performs notification work concurrently.
