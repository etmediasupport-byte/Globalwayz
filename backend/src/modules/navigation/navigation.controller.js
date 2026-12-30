import * as service from './navigation.service.js';

export async function getMenu(req, res) {
  res.json({ success: true, items: await service.getMenu() });
}

export async function getSavedMenu(req, res) {
  res.json({ success: true, ...(await service.getSavedMenu()) });
}

export async function saveMenu(req, res) {
  res.json({ success: true, ...(await service.saveMenu(req.validated.body)) });
}

export async function previewMenu(req, res) {
  res.json({ success: true, ...(await service.previewMenu(req.validated.body.items)) });
}

export async function listRecords(req, res) {
  res.json({ success: true, ...(await service.findRecords()) });
}

export async function updateRecord(req, res) {
  const { kind, id } = req.validated.params;
  await service.updateRecord(kind, id, req.validated.body);
  res.json({ success: true });
}

export async function reorderRecords(req, res) {
  await service.reorderRecords(req.validated.params.kind, req.validated.body.ids);
  res.json({ success: true });
}
