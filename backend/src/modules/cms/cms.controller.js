import { AppError } from '../../utils/AppError.js';
import { convertWordFile } from './cms.import.js';
import * as service from './cms.service.js';

export async function getPage(req, res) {
  res.json({ success: true, ...(await service.getPage(req.validated.query)) });
}

export async function savePage(req, res) {
  const page = await service.saveDraft(req.validated.body, req.user.id);
  res.json({ success: true, page });
}

export async function unpublishPage(req, res) {
  res.json({ success: true, page: await service.unpublish(req.validated.body.target) });
}

export async function previewPage(req, res) {
  res.json({ success: true, ...(await service.previewPage(req.validated.query)) });
}

export async function listPages(req, res) {
  res.json({ success: true, ...(await service.listPages(req.validated.query)) });
}

export async function getPageDocument(req, res) {
  res.json({ success: true, page: await service.getPageDocument(req.validated.params.id) });
}

export async function listRevisions(req, res) {
  const revisions = await service.getRevisions(req.validated.params.id);
  res.json({ success: true, revisions });
}

export async function getRevision(req, res) {
  const { id, revisionId } = req.validated.params;
  res.json({ success: true, revision: await service.getRevision(id, revisionId) });
}

export async function importWordFile(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose a Word document');
  res.json({ success: true, ...(await convertWordFile(req.file)) });
}
