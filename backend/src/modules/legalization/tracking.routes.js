import { Router } from 'express';
import { z } from 'zod';
import { identifyCustomer } from '../../middlewares/identifyCustomer.js';
import { fileRateLimiter, messageRateLimiter } from '../../middlewares/rateLimiter.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from './applications.validation.js';
import { messageSchema, requestParamsSchema } from './cases.validation.js';
import { receiveFile } from './forms.files.js';
import * as controller from './tracking.controller.js';

const params = z.object({ kind: z.enum(['enquiry', 'application']), id: z.guid() });

/** For customers. Everything needs a proven email address: see tracking.service.js. */
export const trackingRouter = Router();
trackingRouter.use(identifyCustomer, (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
trackingRouter.get('/', controller.listOwn);
trackingRouter.post(
  '/application/:id/requests/:requestId/files',
  fileRateLimiter,
  receiveFile,
  validate({ params: requestParamsSchema }),
  controller.uploadDocument,
);
trackingRouter.post(
  '/enquiry/:id/link',
  validate({ params: idParamsSchema }),
  controller.continueQuote,
);
trackingRouter.get('/:kind/:id', validate({ params }), controller.openOwn);
trackingRouter.post(
  '/:kind/:id/messages',
  validate({ params, body: messageSchema }),
  messageRateLimiter,
  controller.writeMessage,
);
