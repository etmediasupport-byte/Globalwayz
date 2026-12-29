import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { detectImageExtension, PUBLIC_IMAGES } from './media.upload.js';

export async function uploadImage(req, res) {
  if (!req.file) throw new AppError(400, 'NO_FILE', 'Choose an image');
  const name = `${randomUUID()}.${detectImageExtension(req.file.buffer)}`;
  await mkdir(PUBLIC_IMAGES, { recursive: true });
  await writeFile(path.join(PUBLIC_IMAGES, name), req.file.buffer, { flag: 'wx' });
  res.status(201).json({ success: true, name });
}
