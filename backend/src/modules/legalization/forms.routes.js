import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from './applications.validation.js';
import * as controller from './forms.controller.js';
import {
  formListSchema,
  formPreviewSchema,
  formSettingsSchema,
  newFormSchema,
  saveFormSchema,
  versionParamsSchema,
} from './forms.schema.js';
import { archiveSchema } from './legalization.validation.js';

const canManage = requirePermissions(PERMISSIONS.LEGALIZATION_MANAGE);
const params = idParamsSchema;

/** The form builder. Mount behind authenticate. */
export const formsRouter = Router();
formsRouter
  .route('/')
  .get(validate({ query: formListSchema }), controller.listForms)
  .post(canManage, validate({ body: newFormSchema }), controller.createForm);
formsRouter.post('/preview', validate({ body: formPreviewSchema }), controller.previewForm);
formsRouter
  .route('/:id')
  .get(validate({ params }), controller.getForm)
  .put(canManage, validate({ params, body: saveFormSchema }), controller.saveForm)
  .delete(canManage, validate({ params }), controller.deleteForm);
formsRouter.put(
  '/:id/settings',
  canManage,
  validate({ params, body: formSettingsSchema }),
  controller.saveSettings,
);
formsRouter.post('/:id/unpublish', canManage, validate({ params }), controller.unpublishForm);
formsRouter.patch(
  '/:id/archive',
  canManage,
  validate({ params, body: archiveSchema }),
  controller.setFormArchived,
);
formsRouter.get('/:id/versions', validate({ params }), controller.listVersions);
formsRouter.get(
  '/:id/versions/:versionId',
  validate({ params: versionParamsSchema }),
  controller.getVersion,
);
