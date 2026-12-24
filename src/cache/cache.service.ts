import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);

  constructor(
    private readonly config: ConfigService,
    @Optional()
    redis?: Redis,
  ) {
    this.redis =
      redis ??
      new Redis({
        host: config.get<string>('REDIS_HOST', '127.0.0.1'),
        port: config.get<number>('REDIS_PORT', 6379),
        password: config.get<string>('REDIS_PASSWORD') || undefined,
        lazyConnect: true,
        maxRetriesPerRequest: null,
        enableReadyCheck: true,
      });
  }

  private readonly redis: Redis;

  async onModuleInit(): Promise<void> {
    this.redis.on('error', (error: Error) => {
      this.logger.warn(`Redis unavailable: ${error.message}`);
    });
    try {
      await this.redis.connect();
    } catch (error) {
      this.logger.warn(`Redis connection failed: ${(error as Error).message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.get(key);
      if (value === null) {
        this.logger.debug(`cache miss key=${key}`);
        return null;
      }
      this.logger.debug(`cache hit key=${key}`);
      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.warn(`cache read failed key=${key}: ${(error as Error).message}`);
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    try {
      const ttl = ttlSeconds ?? this.config.get<number>('CACHE_TTL_SECONDS', 300);
      await this.redis.set(key, JSON.stringify(value), 'EX', ttl);
    } catch (error) {
      this.logger.warn(`cache write failed key=${key}: ${(error as Error).message}`);
    }
  }

  async invalidatePrefix(prefix: string): Promise<void> {
    try {
      let cursor = '0';
      do {
        const [next, keys] = await this.redis.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = next;
        if (keys.length > 0) await this.redis.del(...keys);
      } while (cursor !== '0');
    } catch (error) {
      this.logger.warn(`cache invalidation failed prefix=${prefix}: ${(error as Error).message}`);
    }
  }

  async ping(): Promise<boolean> {
    try {
      return (await this.redis.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  projectListScope(user: { id: string; roles: string[] }): 'admin' | `user:${string}` {
    return user.roles.includes('ADMIN') ? 'admin' : `user:${user.id}`;
  }

  projectListKey(scope: 'admin' | `user:${string}`): string {
    return `day12:projects:list:${scope}`;
  }
}
