import { describe, expect, it } from 'vitest';
import { loadConfig, resolveHost } from '../src/config.js';

describe('config', () => {
  it('defaults to loopback and never to 0.0.0.0', () => {
    expect(resolveHost(undefined)).toBe('127.0.0.1');
    expect(loadConfig({ USE_MEMORY_DB: 'true' }).host).toBe('127.0.0.1');
  });

  it('HOST=auto picks the first non-internal IPv4 address', () => {
    const ifaces = {
      lo: [{ family: 'IPv4', address: '127.0.0.1', internal: true }],
      eth0: [{ family: 'IPv6', address: 'fe80::1', internal: false }, { family: 'IPv4', address: '10.89.0.5', internal: false }],
    };
    expect(resolveHost('auto', ifaces)).toBe('10.89.0.5');
    expect(resolveHost('auto', { lo: ifaces.lo })).toBe('127.0.0.1');
  });

  it('requires a strong JWT secret and a database', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ DATABASE_URL: 'postgresql://x', JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(loadConfig({ DATABASE_URL: 'postgresql://x', JWT_SECRET: 'x'.repeat(32) }).jwtSecret).toHaveLength(32);
  });
});
