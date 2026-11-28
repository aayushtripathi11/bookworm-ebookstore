import { loadConfig } from '../config.js';
import { createDb } from './index.js';
import { seed } from './seed.js';
import { logger } from '../lib/logger.js';

const config = loadConfig();
const db = await createDb(config);
const result = await seed(db, { demoUserPassword: config.demoUserPassword });
logger.info('Seed complete', result);
await db.close();
