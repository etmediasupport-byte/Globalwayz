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

const MAX_SAMPLE_MB = 10;

/** Reads one file named "file" into memory. */
export const receiveSample = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SAMPLE_MB * 1024 * 1024, files: 1 },
}).single('file');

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

async function save(buffer, extension) {
  const name = `${randomUUID()}.${extension}`;
  await mkdir(PUBLIC_IMAGES, { recursive: true });
  await writeFile(path.join(PUBLIC_IMAGES, name), buffer, { flag: 'wx' });
  return name;
}

/** Saves an image under a random name, and resolves to that name. */
export const saveImage = async (buffer) => save(buffer, detectImageExtension(buffer));

/** The same for an example of a document, which may also be a PDF. Everyone can open it. */
export const saveSample = async (buffer) =>
  save(buffer, startsWith(buffer, [...Buffer.from('%PDF-')]) ? 'pdf' : detectImageExtension(buffer));
