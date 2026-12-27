import { Router } from 'express';
import { apiRateLimiter } from '../middlewares/rateLimiter.js';
import { healthRouter } from './health.routes.js';

export const apiRouter = Router();

// Not rate limited, so uptime monitoring is never blocked.
apiRouter.use('/health', healthRouter);

apiRouter.use(apiRateLimiter);

// Mount module routers here, e.g. apiRouter.use('/orders', ordersRouter);
