# Redis Caching

## Workflow

```text
Client -> API -> Authorization scope -> Redis
                         |             |
                         hit           miss
                         |             |
                       response    PostgreSQL
                                      |
                                  JSON cache
                                      |
                                   response
```

`CacheService` reads and writes JSON. Redis outages return cache misses and write failures are logged; database reads remain available.

## Configuration

- `REDIS_HOST`
- `REDIS_PORT`
- `REDIS_PASSWORD`
- `CACHE_TTL_SECONDS`

Project list keys:

- `day12:projects:list:admin`
- `day12:projects:list:user:<user-id>`

Sensitive authenticated responses are never shared across authorization scopes.
