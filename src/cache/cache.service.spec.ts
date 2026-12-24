import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CacheService } from './cache.service';

describe('CacheService', () => {
  it('handles cache miss and hit safely', async () => {
    const redis = {
      get: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(JSON.stringify({ id: '1' })),
    } as unknown as Redis;
    const service = new CacheService(new ConfigService({ CACHE_TTL_SECONDS: 300 }), redis);

    await expect(service.get('projects:1')).resolves.toBeNull();
    await expect(service.get('projects:1')).resolves.toEqual({ id: '1' });
  });

  it('isolates project list cache by authorization scope', () => {
    const redis = {} as Redis;
    const service = new CacheService(new ConfigService({ CACHE_TTL_SECONDS: 300 }), redis);

    expect(service.projectListScope({ id: 'u1', roles: ['USER'] })).toBe('user:u1');
    expect(service.projectListScope({ id: 'a1', roles: ['ADMIN'] })).toBe('admin');
  });

  it('degrades safely when Redis is unavailable', async () => {
    const redis = {
      get: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      set: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
      ping: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    } as unknown as Redis;
    const service = new CacheService(new ConfigService({ CACHE_TTL_SECONDS: 300 }), redis);

    await expect(service.get('projects:list')).resolves.toBeNull();
    await expect(service.ping()).resolves.toBe(false);
    await expect(service.set('projects:list', [])).resolves.toBeUndefined();
  });
});
