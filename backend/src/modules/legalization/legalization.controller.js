import { isEmailConfigured } from '../../integrations/email/mailer.js';
import { calculateQuote } from './legalization.pricing.js';
import * as service from './legalization.service.js';

// --- Admin ---

export async function listItems(req, res) {
  res.json({ success: true, ...(await service.listItems(req.resource, req.validated.query)) });
}

export async function createItem(req, res) {
  const item = await service.createItem(req.resource, req.validated.body);
  res.status(201).json({ success: true, item });
}

export async function updateItem(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.updateItem(req.resource, params.id, body) });
}

export async function setItemStatus(req, res) {
  const { params, body } = req.validated;
  const item = await service.setItemStatus(req.resource, params.id, body.isActive);
  res.json({ success: true, item });
}

export async function getItem(req, res) {
  res.json({ success: true, item: await service.getItem(req.resource, req.validated.params.id) });
}

export async function setItemPublished(req, res) {
  const { params, body } = req.validated;
  const item = await service.setItemPublished(req.resource, params.id, body.isPublished);
  res.json({ success: true, item });
}

export async function changeItems(req, res) {
  res.json({ success: true, count: await service.changeItems(req.resource, req.validated.body) });
}

export async function setItemArchived(req, res) {
  const { params, body } = req.validated;
  const item = await service.setItemArchived(req.resource, params.id, body.isArchived);
  res.json({ success: true, item });
}

export async function deleteItem(req, res) {
  await service.deleteItem(req.resource, req.validated.params.id);
  res.json({ success: true });
}

export async function references(req, res) {
  res.json({ success: true, references: await service.getReferences() });
}

export async function statistics(req, res) {
  res.json({ success: true, statistics: await service.getStatistics() });
}

export async function formFields(req, res) {
  res.json({ success: true, fields: await service.getFormFields() });
}

/** Also prices services that are not published yet. */
export async function adminQuote(req, res) {
  const { serviceId, ...choices } = req.validated.query;
  res.json({ success: true, quote: await calculateQuote(serviceId, choices) });
}

export function emailStatus(req, res) {
  res.json({ success: true, isConfigured: isEmailConfigured });
}

// --- Public ---

export async function overview(req, res) {
  res.json({ success: true, ...(await service.getOverview()) });
}

export async function servicePage(req, res) {
  res.json({ success: true, service: await service.getServicePage(req.validated.params.slug) });
}

export async function quote(req, res) {
  const { params, query } = req.validated;
  res.json({ success: true, quote: await service.getQuote(params.slug, query) });
}
