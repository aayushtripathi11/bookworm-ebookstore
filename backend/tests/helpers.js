import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { loadConfig } from '../src/config.js';
import { createDb } from '../src/db/index.js';
import { seed } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

/** Boots an isolated in-memory app. A fresh random demo password is generated per run. */
export async function buildTestApp() {
  const demoPassword = randomBytes(12).toString('hex');
  const config = loadConfig({
    USE_MEMORY_DB: 'true',
    RATE_LIMIT_DISABLED: 'true',
    DEMO_USER_PASSWORD: demoPassword,
  });
  const db = await createDb(config);
  await seed(db, { demoUserPassword: demoPassword });
  const app = createApp({ db, config });
  return { app, db, demoPassword, agent: () => request.agent(app) };
}

export const validAddress = {
  firstName: 'Asha', lastName: 'Rao', line1: '1 MG Road', city: 'Pune', pin: '411001',
  state: 'Maharashtra', country: 'India', phone: '9876543210', email: 'asha@example.com',
};

export const goodCard = {
  method: 'credit_card', cardNumber: '4242 4242 4242 4242', nameOnCard: 'Asha Rao', cvv: '123', expiry: '12/2099',
};
