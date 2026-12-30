import * as service from './applications.service.js';
import { seesAll } from './cases.list.js';
import { assertCanOpen } from './cases.routes.js';
import { createReviewToken } from './reviews.service.js';

export async function submitEnquiry(req, res) {
  await service.submitEnquiry(req.validated.body);
  res.status(201).json({ success: true });
}

export async function createApplication(req, res) {
  const { body } = req.validated;
  const { user } = req;
  if (body.enquiryId) await assertCanOpen('enquiry', body.enquiryId, user);
  // Otherwise it would be hidden from the person who added it.
  const values = seesAll(user) ? body : { ...body, assignedToId: user.id };
  const item = await service.createApplication(values, user.id);
  res.status(201).json({ success: true, item });
}

export async function updateApplication(req, res) {
  const { params, body } = req.validated;
  const item = await service.updateApplication(params.id, body, req.user.id);
  res.json({ success: true, item });
}

export async function getForm(req, res) {
  res.json({ success: true, form: await service.getApplicationForm(req.validated.params.id) });
}

export async function saveForm(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.saveForm(params.id, body, req.user.id) });
}

export async function uploadFile(req, res) {
  const { params, body } = req.validated;
  const file = await service.uploadApplicationFile(params.id, body, req.file);
  res.status(201).json({ success: true, file });
}

export async function createReviewLink(req, res) {
  const token = await createReviewToken(await service.getApplication(req.validated.params.id));
  res.status(201).json({ success: true, token });
}
