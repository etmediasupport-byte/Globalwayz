import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

/** Website images only. Customers' documents belong in the private folder (middlewares/upload.js). */
export const PUBLIC_IMAGES = path.join(env.STORAGE_ROOT, 'public-images');

const MAX_IMAGE_MB = 5;

/** Reads one file named "image" into memory, so its contents can be checked before saving. */
export const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_MB * 1024 * 1024, files: 1 },
}).single('image');

const startsWith = (buffer, bytes, offset = 0) =>
  buffer.subarray(offset, offset + bytes.length).equals(Buffer.from(bytes));

/** Goes by the file's first bytes, because the name and type sent by a browser can be wrong. */
export function detectImageExtension(buffer) {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(buffer, [...Buffer.from('RIFF')]) && startsWith(buffer, [...Buffer.from('WEBP')], 8)) {
    return 'webp';
  }
  throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Choose a JPEG, PNG or WebP image');
}

/** Saves an image under a random name, and resolves to that name. */
export async function saveImage(buffer) {
  const name = `${randomUUID()}.${detectImageExtension(buffer)}`;
  await mkdir(PUBLIC_IMAGES, { recursive: true });
  await writeFile(path.join(PUBLIC_IMAGES, name), buffer, { flag: 'wx' });
  return name;
}
