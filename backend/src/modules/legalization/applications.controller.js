import * as service from './applications.service.js';

export async function submitEnquiry(req, res) {
  await service.submitEnquiry(req.validated.body);
  res.status(201).json({ success: true });
}

export async function listEnquiries(req, res) {
  res.json({ success: true, ...(await service.listEnquiries(req.validated.query)) });
}

export async function setEnquiryStatus(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.setEnquiryStatus(params.id, body.status) });
}

export async function setEnquiryArchived(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.setEnquiryArchived(params.id, body.isArchived) });
}

export async function listApplications(req, res) {
  res.json({ success: true, ...(await service.listApplications(req.validated.query)) });
}

export async function getApplication(req, res) {
  res.json({ success: true, item: await service.getApplication(req.validated.params.id) });
}

export async function createApplication(req, res) {
  const item = await service.createApplication(req.validated.body, req.user.id);
  res.status(201).json({ success: true, item });
}

export async function updateApplication(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.updateApplication(params.id, body) });
}

export async function getForm(req, res) {
  res.json({ success: true, form: await service.getApplicationForm(req.validated.params.id) });
}

export async function saveForm(req, res) {
  const { params, body } = req.validated;
  res.json({ success: true, item: await service.saveForm(params.id, body) });
}

export async function uploadFile(req, res) {
  const { params, body } = req.validated;
  const file = await service.uploadApplicationFile(params.id, body, req.file);
  res.status(201).json({ success: true, file });
}

export async function downloadFile(req, res) {
  const { id, fileId } = req.validated.params;
  const { path, name } = await service.getApplicationFile(id, fileId);
  // Always saved, never opened by the browser as a page of this website.
  res.download(path, name, { dotfiles: 'allow', cacheControl: false });
}

export async function addEvent(req, res) {
  const { params, body } = req.validated;
  const item = await service.addEvent(params.id, body, req.user.id);
  res.status(201).json({ success: true, item });
}

export async function setApplicationArchived(req, res) {
  const { params, body } = req.validated;
  const item = await service.setApplicationArchived(params.id, body.isArchived);
  res.json({ success: true, item });
}
