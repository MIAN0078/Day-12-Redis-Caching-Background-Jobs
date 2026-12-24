import { isURL } from 'class-validator';

export interface Environment {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_TTL: string;
  JWT_REFRESH_TTL: string;
  CORS_ORIGINS: string;
  REFRESH_COOKIE_NAME: string;
  REFRESH_COOKIE_SECURE: string;
  REFRESH_COOKIE_SAME_SITE: 'strict' | 'lax' | 'none';
  REFRESH_COOKIE_DOMAIN: string;
  TRUST_PROXY: string;
  BOOTSTRAP_ADMIN_EMAIL: string;
  BOOTSTRAP_ADMIN_PASSWORD: string;
  THROTTLE_TTL_MS: number;
  THROTTLE_LIMIT: number;
  LOGIN_MAX_FAILURES: number;
  LOGIN_LOCKOUT_SECONDS: number;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD: string;
  CACHE_TTL_SECONDS: number;
  QUEUE_ATTEMPTS: number;
  QUEUE_BACKOFF_MS: number;
}

export function validateEnvironment(config: Record<string, unknown>): Environment {
  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  for (const key of required) {
    if (typeof config[key] !== 'string' || config[key].length === 0) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
  }
  const accessSecret = String(config.JWT_ACCESS_SECRET);
  const refreshSecret = String(config.JWT_REFRESH_SECRET);
  if (accessSecret.length < 32 || refreshSecret.length < 32) {
    throw new Error('JWT secrets must each contain at least 32 characters.');
  }
  const knownPlaceholders = [
    'replace-with-at-least-32-random-bytes-for-local-development',
    'replace-with-a-different-at-least-32-random-bytes',
  ];
  if (knownPlaceholders.includes(accessSecret) || knownPlaceholders.includes(refreshSecret)) {
    throw new Error('JWT secrets must be replaced with unique cryptographically random values.');
  }
  if (accessSecret === refreshSecret) {
    throw new Error('JWT access and refresh secrets must be different.');
  }
  const sameSite = String(config.REFRESH_COOKIE_SAME_SITE ?? 'strict').toLowerCase();
  if (!['strict', 'lax', 'none'].includes(sameSite)) {
    throw new Error('REFRESH_COOKIE_SAME_SITE must be strict, lax, or none.');
  }
  const secure = String(config.REFRESH_COOKIE_SECURE ?? 'false').toLowerCase();
  if (!['true', 'false'].includes(secure)) {
    throw new Error('REFRESH_COOKIE_SECURE must be true or false.');
  }
  if (sameSite === 'none' && secure !== 'true') {
    throw new Error('SameSite=None requires REFRESH_COOKIE_SECURE=true.');
  }
  const trustProxy = String(config.TRUST_PROXY ?? 'false').toLowerCase();
  if (!['true', 'false'].includes(trustProxy)) {
    throw new Error('TRUST_PROXY must be true or false.');
  }
  const databaseUrl = String(config.DATABASE_URL);
  if (!isURL(databaseUrl, { protocols: ['postgres', 'postgresql'], require_tld: false })) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }
  const port = Number(config.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }
  if (config.NODE_ENV === 'production' && secure !== 'true') {
    throw new Error('REFRESH_COOKIE_SECURE must be true in production.');
  }
  const accessTtl = String(config.JWT_ACCESS_TTL ?? '15m');
  const refreshTtl = String(config.JWT_REFRESH_TTL ?? '7d');
  const accessSeconds = ttlSeconds(accessTtl);
  const refreshSeconds = ttlSeconds(refreshTtl);
  if (accessSeconds > 3600 || refreshSeconds <= accessSeconds) {
    throw new Error(
      'JWT access lifetime must be at most one hour and shorter than refresh lifetime.',
    );
  }
  const cookieName = String(config.REFRESH_COOKIE_NAME ?? 'refresh_token');
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(cookieName)) {
    throw new Error('REFRESH_COOKIE_NAME must be a simple cookie name.');
  }
  const throttleTtl = positiveInteger(config.THROTTLE_TTL_MS, 60_000, 1, 3_600_000);
  const throttleLimit = positiveInteger(config.THROTTLE_LIMIT, 30, 1, 1000);
  const loginMaxFailures = positiveInteger(config.LOGIN_MAX_FAILURES, 5, 2, 100);
  const loginLockoutSeconds = positiveInteger(config.LOGIN_LOCKOUT_SECONDS, 300, 30, 86400);
  const redisPort = positiveInteger(config.REDIS_PORT, 6379, 1, 65535);
  const cacheTtl = positiveInteger(config.CACHE_TTL_SECONDS, 300, 1, 86400);
  const queueAttempts = positiveInteger(config.QUEUE_ATTEMPTS, 5, 1, 20);
  const queueBackoff = positiveInteger(config.QUEUE_BACKOFF_MS, 1000, 100, 3_600_000);
  if (config.NODE_ENV === 'production' && String(config.CORS_ORIGINS ?? '').trim().length === 0) {
    throw new Error('CORS_ORIGINS must contain explicit origins in production.');
  }

  return {
    NODE_ENV: String(config.NODE_ENV ?? 'development'),
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: accessSecret,
    JWT_REFRESH_SECRET: refreshSecret,
    JWT_ACCESS_TTL: accessTtl,
    JWT_REFRESH_TTL: refreshTtl,
    CORS_ORIGINS: String(config.CORS_ORIGINS ?? ''),
    REFRESH_COOKIE_NAME: cookieName,
    REFRESH_COOKIE_SECURE: secure,
    REFRESH_COOKIE_SAME_SITE: sameSite as Environment['REFRESH_COOKIE_SAME_SITE'],
    REFRESH_COOKIE_DOMAIN: String(config.REFRESH_COOKIE_DOMAIN ?? ''),
    TRUST_PROXY: trustProxy,
    BOOTSTRAP_ADMIN_EMAIL: String(config.BOOTSTRAP_ADMIN_EMAIL ?? ''),
    BOOTSTRAP_ADMIN_PASSWORD: String(config.BOOTSTRAP_ADMIN_PASSWORD ?? ''),
    THROTTLE_TTL_MS: throttleTtl,
    THROTTLE_LIMIT: throttleLimit,
    LOGIN_MAX_FAILURES: loginMaxFailures,
    LOGIN_LOCKOUT_SECONDS: loginLockoutSeconds,
    REDIS_HOST: String(config.REDIS_HOST ?? '127.0.0.1'),
    REDIS_PORT: redisPort,
    REDIS_PASSWORD: String(config.REDIS_PASSWORD ?? ''),
    CACHE_TTL_SECONDS: cacheTtl,
    QUEUE_ATTEMPTS: queueAttempts,
    QUEUE_BACKOFF_MS: queueBackoff,
  };
}

function positiveInteger(value: unknown, fallback: number, min: number, max: number): number {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid numeric security configuration (allowed ${min}-${max}).`);
  }
  return parsed;
}

function ttlSeconds(value: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) throw new Error('JWT TTL must use seconds, minutes, hours, or days (e.g. 15m).');
  const multiplier = { s: 1, m: 60, h: 3600, d: 86400 }[match[2] as 's' | 'm' | 'h' | 'd'];
  const seconds = Number(match[1]) * multiplier;
  if (!Number.isSafeInteger(seconds) || seconds < 1) throw new Error('Invalid JWT TTL.');
  return seconds;
}
