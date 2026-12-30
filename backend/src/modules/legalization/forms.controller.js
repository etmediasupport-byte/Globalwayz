import * as service from './forms.service.js';

export async function listForms(req, res) {
  res.json({ success: true, ...(await service.listForms(req.validated.query)) });
}

export async function createForm(req, res) {
  res.status(201).json({ success: true, form: await service.createForm(req.validated.body) });
}

export async function getForm(req, res) {
  res.json({ success: true, form: await service.getForm(req.validated.params.id) });
}

export async function saveForm(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, form: await service.saveForm(params.id, body, req.user.id) });
}

export async function saveSettings(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, form: await service.saveSettings(params.id, body) });
}

export async function unpublishForm(req, res) {
  res.json({ success: true, form: await service.unpublishForm(req.validated.params.id) });
}

export async function setFormArchived(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, form: await service.setFormArchived(params.id, body.isArchived) });
}

export async function deleteForm(req, res) {
  await service.deleteForm(req.validated.params.id);
  res.json({ success: true });
}

export async function listVersions(req, res) {
  res.json({ success: true, versions: await service.getVersions(req.validated.params.id) });
}

export async function getVersion(req, res) {
  const { id, versionId } = req.validated.params;
  res.json({ success: true, version: await service.getVersion(id, versionId) });
}

export async function previewForm(req, res) {
  res.json({ success: true, form: await service.previewForm(req.validated.body) });
}
