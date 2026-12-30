import { validate } from '../../middlewares/validate.js';
import * as controller from './applications.controller.js';
import { applicationSchema, idParamsSchema } from './applications.validation.js';
import * as cases from './cases.controller.js';
import { caseRouter } from './cases.routes.js';
import {
  checkRequestSchema,
  requestDocumentsSchema,
  requestParamsSchema,
} from './cases.validation.js';
import { receiveFile } from './forms.files.js';
import { fileParamsSchema, staffFileSchema, staffFormSchema } from './forms.schema.js';

const params = idParamsSchema;

/** Mount behind authenticate. */
export const enquiriesRouter = caseRouter('enquiry');

/** Mount behind authenticate. */
export const applicationsRouter = caseRouter('application');
applicationsRouter.post(
  '/',
  validate({ body: applicationSchema }),
  controller.createApplication,
);
applicationsRouter.put(
  '/:id',
  validate({ params, body: applicationSchema }),
  controller.updateApplication,
);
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
  cases.downloadFile,
);
applicationsRouter.post(
  '/:id/requests',
  validate({ params, body: requestDocumentsSchema }),
  cases.requestDocuments,
);
applicationsRouter.patch(
  '/:id/requests/:requestId',
  validate({ params: requestParamsSchema, body: checkRequestSchema }),
  cases.checkRequest,
);
applicationsRouter.post('/:id/review-link', validate({ params }), controller.createReviewLink);
