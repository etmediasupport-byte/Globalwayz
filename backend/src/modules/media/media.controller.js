import { AppError } from '../../utils/AppError.js';
import { saveImage, saveSample } from './media.upload.js';

export async function uploadImage(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose an image');
  res.status(201).json({ success: true, name: await saveImage(req.file.buffer) });
}

export async function uploadSample(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose a file');
  res.status(201).json({ success: true, name: await saveSample(req.file.buffer) });
}
