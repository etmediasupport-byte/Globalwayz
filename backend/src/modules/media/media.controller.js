import { AppError } from '../../utils/AppError.js';
import { saveImage } from './media.upload.js';

export async function uploadImage(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose an image');
  res.status(201).json({ success: true, name: await saveImage(req.file.buffer) });
}
