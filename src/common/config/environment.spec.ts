import { validateEnvironment } from './environment';

describe('environment security validation', () => {
  const base = {
    NODE_ENV: 'development',
    PORT: '31012',
    DATABASE_URL: 'postgresql://day12:secret@localhost:55442/day12_redis',
    JWT_ACCESS_SECRET: 'unique-access-secret-with-more-than-32-characters',
    JWT_REFRESH_SECRET: 'unique-refresh-secret-with-more-than-32-characters',
  };

  it('rejects shipped JWT placeholder values', () => {
    expect(() =>
      validateEnvironment({
        ...base,
        JWT_ACCESS_SECRET: 'replace-with-at-least-32-random-bytes-for-local-development',
      }),
    ).toThrow('JWT secrets must be replaced');
  });

  it('requires explicit CORS origins in production', () => {
    expect(() =>
      validateEnvironment({
        ...base,
        NODE_ENV: 'production',
        REFRESH_COOKIE_SECURE: 'true',
        CORS_ORIGINS: '',
      }),
    ).toThrow('CORS_ORIGINS');
  });

  it('rejects invalid UUID-independent numeric security settings', () => {
    expect(() =>
      validateEnvironment({ ...base, THROTTLE_LIMIT: '0' }),
    ).toThrow('Invalid numeric security configuration');
  });
});
