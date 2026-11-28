import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const schemaPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');

// Return NUMERIC as JS numbers (all money columns are NUMERIC(10,2); ratings NUMERIC(2,1)).
pg.types.setTypeParser(1700, (v) => Number(v));

/**
 * Creates a pool-like object exposing `query` and `withTransaction`.
 * - Real PostgreSQL via DATABASE_URL (production / docker-compose)
 * - pg-mem (in-memory, Postgres compatible) for demo mode and tests
 */
export async function createDb(config) {
  let pool;
  if (config.useMemoryDb) {
    const { newDb } = await import('pg-mem');
    const mem = newDb({ autoCreateForeignKeyIndices: true });
    const adapter = mem.adapters.createPg();
    pool = new adapter.Pool();
  } else {
    pool = new pg.Pool({
      connectionString: config.databaseUrl,
      ssl: config.dbSsl ? { rejectUnauthorized: true } : undefined,
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }

  const db = {
    query: (text, params) => pool.query(text, params),
    async withTransaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (t, p) => client.query(t, p) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };

  await db.query(readFileSync(schemaPath, 'utf8'));
  return db;
}
