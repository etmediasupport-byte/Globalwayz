import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import * as controller from './applications.controller.js';
import {
  applicationListSchema,
  applicationSchema,
  enquiryListSchema,
  enquiryStatusSchema,
  eventSchema,
  idParamsSchema,
} from './applications.validation.js';
import { receiveFile } from './forms.files.js';
import { fileParamsSchema, staffFileSchema, staffFormSchema } from './forms.schema.js';
import { archiveSchema } from './legalization.validation.js';

const canHandle = requirePermissions(PERMISSIONS.LEGALIZATION_APPLICATIONS);
const params = idParamsSchema;

/** Mount behind authenticate. */
export const enquiriesRouter = Router();
enquiriesRouter.use(canHandle);
enquiriesRouter.get('/', validate({ query: enquiryListSchema }), controller.listEnquiries);
enquiriesRouter.patch(
  '/:id/status',
  validate({ params, body: enquiryStatusSchema }),
  controller.setEnquiryStatus,
);
enquiriesRouter.patch(
  '/:id/archive',
  validate({ params, body: archiveSchema }),
  controller.setEnquiryArchived,
);

/** Mount behind authenticate. */
export const applicationsRouter = Router();
applicationsRouter.use(canHandle);
applicationsRouter
  .route('/')
  .get(validate({ query: applicationListSchema }), controller.listApplications)
  .post(validate({ body: applicationSchema }), controller.createApplication);
applicationsRouter
  .route('/:id')
  .get(validate({ params }), controller.getApplication)
  .put(validate({ params, body: applicationSchema }), controller.updateApplication);
applicationsRouter
  .route('/:id/form')
  .get(validate({ params }), controller.getForm)
  .put(validate({ params, body: staffFormSchema }), controller.saveForm);
applicationsRouter.post(
  '/:id/files',
  receiveFile,
  validate({ params, body: staffFileSchema }),
  controller.uploadFile,
);
applicationsRouter.get(
  '/:id/files/:fileId',
  validate({ params: fileParamsSchema }),
  controller.downloadFile,
);
applicationsRouter.post(
  '/:id/events',
  validate({ params, body: eventSchema }),
  controller.addEvent,
);
applicationsRouter.patch(
  '/:id/archive',
  validate({ params, body: archiveSchema }),
  controller.setApplicationArchived,
);
