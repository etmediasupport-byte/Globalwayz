import { Router } from 'express';
import { apiRateLimiter } from '../middlewares/rateLimiter.js';
import { analyticsRouter } from '../modules/analytics/analytics.routes.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { cmsRouter } from '../modules/cms/cms.routes.js';
import { legalizationRouter } from '../modules/legalization/legalization.routes.js';
import { mediaRouter } from '../modules/media/media.routes.js';
import { navigationRouter } from '../modules/navigation/navigation.routes.js';
import { healthRouter } from './health.routes.js';

export const apiRouter = Router();

// Not rate limited, so uptime monitoring is never blocked.
apiRouter.use('/health', healthRouter);

// Not rate limited either, because one page can show many images.
apiRouter.use('/media', mediaRouter);

apiRouter.use(apiRateLimiter);

apiRouter.use('/auth', authRouter);
apiRouter.use('/analytics', analyticsRouter);
apiRouter.use('/cms', cmsRouter);
apiRouter.use('/legalization', legalizationRouter);
apiRouter.use('/navigation', navigationRouter);

// Mount module routers here, e.g. apiRouter.use('/orders', ordersRouter);
