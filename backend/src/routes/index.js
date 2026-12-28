import { Router } from 'express';
import { apiRateLimiter } from '../middlewares/rateLimiter.js';
import { analyticsRouter } from '../modules/analytics/analytics.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { healthRouter } from './health.routes.js';

export const apiRouter = Router();

// Not rate limited, so uptime monitoring is never blocked.
apiRouter.use('/health', healthRouter);

apiRouter.use(apiRateLimiter);

apiRouter.use('/auth', authRouter);
apiRouter.use('/analytics', analyticsRouter);

// Mount module routers here, e.g. apiRouter.use('/orders', ordersRouter);
