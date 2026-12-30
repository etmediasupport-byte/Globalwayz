import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { requirePermissions } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { idParamsSchema } from './applications.validation.js';
import { seesAll } from './cases.list.js';
import * as controller from './cases.controller.js';
import { isAssignedTo } from './cases.repository.js';
import * as schemas from './cases.validation.js';
import { notFound } from './legalization.service.js';
import { archiveSchema } from './legalization.validation.js';

const params = idParamsSchema;
const canHandle = requirePermissions(PERMISSIONS.LEGALIZATION_APPLICATIONS);
const canExport = requirePermissions(PERMISSIONS.LEGALIZATION_EXPORT);
const canSeeAll = requirePermissions(PERMISSIONS.LEGALIZATION_ALL_APPLICATIONS);

/** Others get the same answer as for something that does not exist. */
export async function assertCanOpen(kind, id, user) {
  if (!seesAll(user) && !(await isAssignedTo(kind, id, user.id))) throw notFound();
}

/** The endpoints that enquiries and applications have in common. Mount behind authenticate. */
export function caseRouter(kind) {
  const router = Router();
  const handle = controller.forKind(kind);
  router.use(canHandle);
  router.get('/', validate({ query: schemas.caseListSchema }), handle.list);
  router.get('/export', canExport, validate({ query: schemas.exportSchema }), handle.exportList);
  router.use('/:id', async (req, res, next) => {
    await assertCanOpen(kind, req.params.id, req.user);
    next();
  });
  router.get('/:id', validate({ params }), handle.get);
  router.post(
    '/:id/status',
    validate({ params, body: schemas.changeStatusSchema }),
    handle.changeStatus,
  );
  router.post('/:id/notes', validate({ params, body: schemas.messageSchema }), handle.addNote);
  router.post(
    '/:id/messages',
    validate({ params, body: schemas.messageSchema }),
    handle.sendMessage,
  );
  router.put(
    '/:id/assignee',
    canSeeAll,
    validate({ params, body: schemas.assignSchema }),
    handle.assign,
  );
  router.put(
    '/:id/quote',
    validate({ params, body: schemas.reviseQuoteSchema }),
    handle.reviseQuote,
  );
  router.patch('/:id/archive', validate({ params, body: archiveSchema }), handle.setArchived);
  return router;
}

export const auditRouter = Router();
auditRouter.get('/', canSeeAll, validate({ query: schemas.auditSchema }), controller.listAudit);
