import * as service from './reviews.service.js';

export async function openReview(req, res) {
  res.json({ success: true, ...(await service.openReview(req.validated.body.token)) });
}

export async function sendReview(req, res) {
  await service.sendReview(req.validated.body, req.file);
  res.status(201).json({ success: true });
}
