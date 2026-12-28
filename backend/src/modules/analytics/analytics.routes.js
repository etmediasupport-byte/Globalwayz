import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authorizeRoles } from '../../middlewares/authorize.js';
import { adminOverview } from './analytics.controller.js';

export const analyticsRouter = Router();

analyticsRouter.get(
  '/admin-overview',
  authenticate,
  authorizeRoles(ROLES.SUPER_ADMIN),
  adminOverview,
);
