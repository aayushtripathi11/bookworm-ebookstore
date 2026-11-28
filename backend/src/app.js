import path from 'node:path';
import { existsSync } from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { HttpError } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { attachUser } from './middleware/auth.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { shopRoutes } from './routes/shop.js';

export function createApp({ db, config }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());
  app.use(attachUser(config));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  const ctx = { db, config };
  app.use('/api/auth', authRoutes(ctx));
  app.use('/api', catalogRoutes(ctx));
  app.use('/api', shopRoutes(ctx));

  // Optional: serve the built frontend (single-container deployment)
  if (config.staticDir && existsSync(config.staticDir)) {
    app.use(express.static(config.staticDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.resolve(config.staticDir, 'index.html')));
  }

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
    // Details stay server-side; clients only get a generic message
    logger.error('Unhandled error', { path: req.path, method: req.method, error: err?.message, stack: err?.stack });
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
