# Cache Invalidation

Project create, update, delete, and member changes invalidate `day12:projects:list:*` using Redis `SCAN`.

Stale data trade-off: cached list responses can remain stale only until TTL expiry or mutation invalidation. Individual project lookup is not cached.

Cache invalidation is best-effort. A Redis outage does not fail an otherwise valid database mutation.
