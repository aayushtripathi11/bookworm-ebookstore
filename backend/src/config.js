import { randomBytes } from 'node:crypto';
import { networkInterfaces } from 'node:os';

/**
 * HOST=auto binds to the container's own (non-loopback) IPv4 address instead of 0.0.0.0, so a
 * published port works while the service is still never bound to all interfaces.
 */
export function resolveHost(value, interfaces = networkInterfaces()) {
  if (value !== 'auto') return value || '127.0.0.1';
  for (const addrs of Object.values(interfaces)) {
    const found = addrs?.find((a) => a.family === 'IPv4' && !a.internal);
    if (found) return found.address;
  }
  return '127.0.0.1';
}

/**
 * Reads configuration from the environment. Secrets are never hardcoded:
 * JWT_SECRET must come from the environment (a random one is generated only
 * for the throw-away in-memory demo mode).
 */
export function loadConfig(env = process.env) {
  const useMemoryDb = env.USE_MEMORY_DB === 'true';
  const jwtSecret = env.JWT_SECRET || (useMemoryDb ? randomBytes(48).toString('hex') : '');

  if (!useMemoryDb && !env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required (or set USE_MEMORY_DB=true for the demo mode)');
  }
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long');
  }

  return {
    port: Number(env.PORT || 4000),
    host: resolveHost(env.HOST),
    databaseUrl: env.DATABASE_URL,
    useMemoryDb,
    jwtSecret,
    corsOrigin: env.CORS_ORIGIN || 'http://localhost:5173',
    cookieSecure: env.COOKIE_SECURE === 'true',
    staticDir: env.STATIC_DIR || '',
    seedOnStart: env.SEED_ON_START === 'true',
    demoUserPassword: env.DEMO_USER_PASSWORD || '',
    rateLimit: env.RATE_LIMIT_DISABLED !== 'true',
    dbSsl: env.DB_SSL === 'true',
  };
}
