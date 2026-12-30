import express, { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { uploadImage } from '../media/media.controller.js';
import { receiveImage } from '../media/media.upload.js';
import * as controller from './cms.controller.js';
import { receiveWordFile } from './cms.import.js';
import {
  listPagesSchema,
  pageParamsSchema,
  previewSchema,
  revisionParamsSchema,
  saveSchema,
  targetSchema,
  unpublishSchema,
} from './cms.validation.js';

/** The page builder. Published pages reach the website through the legalization module. */
export const cmsRouter = Router();
const canManage = requirePermissions(PERMISSIONS.LEGALIZATION_MANAGE);

cmsRouter.use(authenticate, requirePermissions(PERMISSIONS.LEGALIZATION_VIEW));
// Long pages are larger than the general limit in app.js, so only signed-in staff may send them.
cmsRouter.use(express.json({ limit: '5mb' }));
cmsRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

cmsRouter.get('/page', validate({ query: targetSchema }), controller.getPage);
cmsRouter.put('/page', canManage, validate({ body: saveSchema }), controller.savePage);
cmsRouter.get('/page/preview', validate({ query: previewSchema }), controller.previewPage);
cmsRouter.post(
  '/page/unpublish',
  canManage,
  validate({ body: unpublishSchema }),
  controller.unpublishPage,
);
cmsRouter.get('/pages', validate({ query: listPagesSchema }), controller.listPages);
cmsRouter.get('/pages/:id', validate({ params: pageParamsSchema }), controller.getPageDocument);
cmsRouter.get(
  '/pages/:id/revisions',
  validate({ params: pageParamsSchema }),
  controller.listRevisions,
);
cmsRouter.get(
  '/pages/:id/revisions/:revisionId',
  validate({ params: revisionParamsSchema }),
  controller.getRevision,
);
cmsRouter.post('/import', canManage, receiveWordFile, controller.importWordFile);
cmsRouter.post('/images', canManage, receiveImage, uploadImage);
