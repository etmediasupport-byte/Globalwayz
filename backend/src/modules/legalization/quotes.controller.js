import * as service from './quotes.service.js';

export async function createQuote(req, res) {
  res.status(201).json({ success: true, ...(await service.createQuote(req.validated.body)) });
}

export async function openQuote(req, res) {
  res.json({ success: true, ...(await service.openQuote(req.validated.body.token)) });
}

/** For services with a form template. */
export async function submitForm(req, res) {
  res.status(201).json({ success: true, ...(await service.submitForm(req.validated.body)) });
}

export async function saveDraft(req, res) {
  res.json({ success: true, ...(await service.saveDraft(req.validated.body)) });
}

export async function changeChoices(req, res) {
  res.json({ success: true, ...(await service.changeChoices(req.validated.body)) });
}

export async function uploadFile(req, res) {
  const file = await service.uploadFile(req.validated.body, req.file);
  res.status(201).json({ success: true, file });
}

export async function applyForQuote(req, res) {
  const reference = await service.applyForQuote(req.validated.body);
  res.status(201).json({ success: true, reference });
}
