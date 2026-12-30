import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import {
  fileRateLimiter,
  publicFormRateLimiter,
  quoteRateLimiter,
} from '../../middlewares/rateLimiter.js';
import { validate } from '../../middlewares/validate.js';
import { submitEnquiry } from './applications.controller.js';
import { applicationsRouter, enquiriesRouter } from './applications.routes.js';
import {
  idParamsSchema,
  newEnquirySchema,
  newQuoteSchema,
  openQuoteSchema,
  quoteApplicationSchema,
  quoteChoicesSchema,
} from './applications.validation.js';
import { receiveFile } from './forms.files.js';
import { auditRouter } from './cases.routes.js';
import { formsRouter } from './forms.routes.js';
import { customerFileSchema, draftSchema, submitFormSchema } from './forms.schema.js';
import * as quotes from './quotes.controller.js';
import { uploadImage, uploadSample } from '../media/media.controller.js';
import { receiveImage, receiveSample } from '../media/media.upload.js';
import * as controller from './legalization.controller.js';
import { getResource } from './legalization.service.js';
import * as reviews from './reviews.controller.js';
import { trackingRouter } from './tracking.routes.js';
import {
  adminQuoteQuerySchema,
  archiveSchema,
  bulkMappingSchema,
  bulkSchema,
  copyContentSchema,
  copyItemsSchema,
  customerReviewSchema,
  itemParamsSchema,
  levelsQuerySchema,
  listQuerySchema,
  mappingSchema,
  openReviewSchema,
  pageQuerySchema,
  placeParamsSchema,
  previewQuerySchema,
  publishSchema,
  quoteQuerySchema,
  reorderSchema,
  reviewStatusSchema,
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

// The secret of a quote is only ever sent in a request body, so it never ends up in server logs.
const quotesRouter = Router();
quotesRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
quotesRouter.post('/', validate({ body: newQuoteSchema }), quoteRateLimiter, quotes.createQuote);
quotesRouter.post('/open', validate({ body: openQuoteSchema }), quotes.openQuote);
quotesRouter.post('/draft', validate({ body: draftSchema }), quotes.saveDraft);
quotesRouter.post(
  '/choices',
  validate({ body: quoteChoicesSchema }),
  quoteRateLimiter,
  quotes.changeChoices,
);
quotesRouter.post(
  '/apply',
  validate({ body: quoteApplicationSchema }),
  quoteRateLimiter,
  quotes.applyForQuote,
);
quotesRouter.post(
  '/submit',
  validate({ body: submitFormSchema }),
  quoteRateLimiter,
  quotes.submitForm,
);
quotesRouter.post(
  '/files',
  fileRateLimiter,
  receiveFile,
  validate({ body: customerFileSchema }),
  quotes.uploadFile,
);
legalizationRouter.use('/quotes', quotesRouter);

// The same goes for the secret with which a customer writes a review.
const reviewsRouter = Router();
reviewsRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
reviewsRouter.post('/open', validate({ body: openReviewSchema }), reviews.openReview);
reviewsRouter.post(
  '/',
  publicFormRateLimiter,
  receiveImage,
  validate({ body: customerReviewSchema }),
  reviews.sendReview,
);
legalizationRouter.use('/reviews', reviewsRouter);

legalizationRouter.use('/tracking', trackingRouter);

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
adminRouter.post('/samples', canManage, receiveSample, uploadSample);
adminRouter.use('/enquiries', enquiriesRouter);
adminRouter.use('/applications', applicationsRouter);
adminRouter.use('/audit', auditRouter);
adminRouter.use('/forms', formsRouter);

adminRouter.get(
  '/content-levels',
  validate({ query: levelsQuerySchema }),
  controller.contentLevels,
);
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

adminRouter.post(
  '/:resource/copy-items',
  canManage,
  loadResource,
  validate({ body: copyItemsSchema }),
  controller.copyItems,
);
adminRouter.get(
  '/:resource/preview',
  validate({ query: previewQuerySchema }),
  controller.previewItems,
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
adminRouter.post(
  '/:resource/reorder',
  canManage,
  loadResource,
  validate({ body: reorderSchema }),
  controller.reorderItems,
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
  '/:resource/:id/approval',
  canManage,
  loadResource,
  validate({ params: itemParamsSchema, body: reviewStatusSchema }),
  controller.setItemApproval,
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
