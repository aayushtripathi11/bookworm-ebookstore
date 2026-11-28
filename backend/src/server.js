import { loadConfig } from './config.js';
import { createDb } from './db/index.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { logger } from './lib/logger.js';

const config = loadConfig();
const db = await createDb(config);

if (config.useMemoryDb || config.seedOnStart) {
  const result = await seed(db, { demoUserPassword: config.demoUserPassword });
  logger.info('Seed check complete', result);
}

const app = createApp({ db, config });
const server = app.listen(config.port, config.host, () => {
  logger.info('Book Worm API listening', { host: config.host, port: config.port, memoryDb: config.useMemoryDb });
});

const shutdown = () => {
  server.close(() => db.close().finally(() => process.exit(0)));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
