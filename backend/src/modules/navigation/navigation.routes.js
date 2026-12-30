import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './navigation.controller.js';
import {
  kindParamsSchema,
  orderSchema,
  previewMenuSchema,
  recordParamsSchema,
  recordSchema,
  saveMenuSchema,
} from './navigation.validation.js';

export const navigationRouter = Router();

navigationRouter.get('/', controller.getMenu);

const adminRouter = Router();
adminRouter.use(authenticate, requirePermissions(PERMISSIONS.NAVIGATION_MANAGE));
adminRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

adminRouter.get('/menu', controller.getSavedMenu);
adminRouter.put('/menu', validate({ body: saveMenuSchema }), controller.saveMenu);
adminRouter.post('/menu/preview', validate({ body: previewMenuSchema }), controller.previewMenu);

// Which services, categories, countries and states the automatic lists may show.
adminRouter.get('/records', controller.listRecords);
adminRouter.put(
  '/records/:kind/order',
  validate({ params: kindParamsSchema, body: orderSchema }),
  controller.reorderRecords,
);
adminRouter.put(
  '/records/:kind/:id',
  validate({ params: recordParamsSchema, body: recordSchema }),
  controller.updateRecord,
);

navigationRouter.use('/admin', adminRouter);
