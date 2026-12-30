import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { serveFrontend } from './middlewares/serveFrontend.js';
import { getPageMeta } from './modules/legalization/legalization.service.js';
import { seoRouter } from './modules/seo/seo.routes.js';
import { apiRouter } from './routes/index.js';

const FRONTEND_BUILD = path.resolve(import.meta.dirname, '../../frontend/dist');

// Searches of the staff can contain a customer's name, email or phone number.
morgan.token('url', (req) => req.originalUrl.split('?')[0]);

// In development Vite serves the frontend instead.
export function createApp({ frontendDirectory = env.isProduction ? FRONTEND_BUILD : null } = {}) {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(cors(corsOptions));
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  // Payments phase: Razorpay webhooks need the raw body, so mount them above express.json().
  // The page editor reads its own, larger requests after checking who sends them.
  const readJson = express.json({ limit: '1mb' });
  app.use((req, res, next) =>
    req.path.startsWith('/api/v1/cms/') ? next() : readJson(req, res, next),
  );
  app.use(cookieParser());

  app.use('/api/v1', apiRouter);
  app.use('/api', notFoundHandler);

  app.use(seoRouter);
  if (frontendDirectory) {
    app.use(serveFrontend(frontendDirectory, { getPageMeta, origin: env.CORS_ORIGINS[0] }));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
