import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { publicFormRateLimiter } from '../../middlewares/rateLimiter.js';
import { validate } from '../../middlewares/validate.js';
import { submitEnquiry } from './applications.controller.js';
import { applicationsRouter, enquiriesRouter } from './applications.routes.js';
import { idParamsSchema, newEnquirySchema } from './applications.validation.js';
import { uploadImage } from '../media/media.controller.js';
import { receiveImage } from '../media/media.upload.js';
import * as controller from './legalization.controller.js';
import { getResource } from './legalization.service.js';
import {
  adminQuoteQuerySchema,
  archiveSchema,
  bulkMappingSchema,
  bulkSchema,
  copyContentSchema,
  itemParamsSchema,
  levelsQuerySchema,
  listQuerySchema,
  mappingSchema,
  pageQuerySchema,
  placeParamsSchema,
  publishSchema,
  quoteQuerySchema,
  simulationQuerySchema,
  slugParamsSchema,
  statusSchema,
} from './legalization.validation.js';

export const legalizationRouter = Router();

// --- Public website ---

legalizationRouter.get('/', controller.overview);
legalizationRouter.get(
  '/services/:slug',
  validate({ params: slugParamsSchema, query: pageQuerySchema }),
  controller.servicePage,
);
legalizationRouter.get(
  '/places/:kind/:slug',
  validate({ params: placeParamsSchema }),
  controller.placePage,
);
legalizationRouter.get(
  '/services/:slug/quote',
  validate({ params: slugParamsSchema, query: quoteQuerySchema }),
  controller.quote,
);

legalizationRouter.post(
  '/enquiries',
  publicFormRateLimiter,
  validate({ body: newEnquirySchema }),
  submitEnquiry,
);

// --- Admin ---

const adminRouter = Router();
const canManage = requirePermissions(PERMISSIONS.LEGALIZATION_MANAGE);

const loadResource = (req, res, next) => {
  req.resource = getResource(req.params.resource);
  next();
};
const validateItem = (req, res, next) => validate({ body: req.resource.schema })(req, res, next);
const validateSavedItem = (req, res, next) =>
  validate({ params: itemParamsSchema, body: req.resource.schema })(req, res, next);

adminRouter.use(authenticate, requirePermissions(PERMISSIONS.LEGALIZATION_VIEW));
adminRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

adminRouter.get('/references', controller.references);
adminRouter.get('/statistics', controller.statistics);
adminRouter.get('/form-fields', controller.formFields);
adminRouter.get('/email-status', controller.emailStatus);
adminRouter.get('/quote', validate({ query: adminQuoteQuerySchema }), controller.adminQuote);
adminRouter.get(
  '/prices/simulation',
  validate({ query: simulationQuerySchema }),
  controller.simulation,
);
adminRouter.post('/images', canManage, receiveImage, uploadImage);
adminRouter.use('/enquiries', enquiriesRouter);
adminRouter.use('/applications', applicationsRouter);

adminRouter.get('/content-levels', validate({ query: levelsQuerySchema }), controller.contentLevels);
adminRouter.post(
  '/mappings/generate',
  canManage,
  validate({ body: bulkMappingSchema }),
  controller.createMappings,
);
adminRouter.post(
  '/mappings/:id/duplicate',
  canManage,
  validate({ params: idParamsSchema, body: mappingSchema }),
  controller.duplicateMapping,
);
adminRouter.post(
  '/:resource/copy',
  canManage,
  loadResource,
  validate({ body: copyContentSchema }),
  controller.copyContent,
);

// The same endpoints for every entry of RESOURCES.
adminRouter
  .route('/:resource')
  .all(loadResource)
  .get(validate({ query: listQuerySchema }), controller.listItems)
  .post(canManage, validateItem, controller.createItem);
adminRouter.post(
  '/:resource/bulk',
  canManage,
  loadResource,
  validate({ body: bulkSchema }),
  controller.changeItems,
);
adminRouter
  .route('/:resource/:id')
  .all(loadResource)
  .get(validate({ params: itemParamsSchema }), controller.getItem)
  .put(canManage, validateSavedItem, controller.updateItem)
  .delete(canManage, validate({ params: itemParamsSchema }), controller.deleteItem);
adminRouter.patch(
  '/:resource/:id/status',
  canManage,
  loadResource,
  validate({ params: itemParamsSchema, body: statusSchema }),
  controller.setItemStatus,
);
adminRouter.patch(
  '/:resource/:id/publish',
  canManage,
  loadResource,
  validate({ params: itemParamsSchema, body: publishSchema }),
  controller.setItemPublished,
);
adminRouter.patch(
  '/:resource/:id/archive',
  canManage,
  loadResource,
  validate({ params: itemParamsSchema, body: archiveSchema }),
  controller.setItemArchived,
);

legalizationRouter.use('/admin', adminRouter);
