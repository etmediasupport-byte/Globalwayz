import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const EXTENSIONS = Object.freeze({
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
});

const privateDirectory = path.join(env.STORAGE_ROOT, 'private');

/**
 * Stores uploads in private storage under random names. Never serve this directory statically:
 * downloads must go through an authorized endpoint.
 * The MIME type is client-supplied, so the documents module must also check file contents.
 */
export const uploadPrivateDocument = multer({
  storage: multer.diskStorage({
    destination: (req, file, callback) => {
      mkdir(privateDirectory, { recursive: true }).then(
        () => callback(null, privateDirectory),
        callback,
      );
    },
    filename: (req, file, callback) => {
      callback(null, `${randomUUID()}${EXTENSIONS[file.mimetype]}`);
    },
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 10 },
  fileFilter: (req, file, callback) => {
    if (Object.hasOwn(EXTENSIONS, file.mimetype)) return callback(null, true);
    return callback(
      new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, JPEG and PNG files are allowed'),
    );
  },
});
