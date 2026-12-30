import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import * as repository from './forms.repository.js';

/*
 * Files uploaded in forms. They are private: only signed-in staff can download them, through the
 * application they belong to.
 */

const DIRECTORY = path.join(env.STORAGE_ROOT, 'private', 'applications');
const MB = 1024 * 1024;
const MAX_FILES = 100;
const KEPT_UNUSED_MS = 7 * 24 * 60 * 60 * 1000;

/** Reads one file named "file" into memory, so its contents can be checked before saving. */
export const receiveFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * MB, files: 1, fields: 5, fieldSize: 1000 },
  defParamCharset: 'utf8',
}).single('file');

const startsWith = (buffer, start, offset = 0) =>
  buffer.subarray(offset, offset + start.length).equals(Buffer.from(start));

/** Goes by the contents, because the name and type sent by a browser can be wrong. */
export function detectFileType(buffer) {
  if (startsWith(buffer, '%PDF-')) return 'PDF';
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'JPG';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'PNG';
  if (startsWith(buffer, 'RIFF') && startsWith(buffer, 'WEBP', 8)) return 'WEBP';
  // The names of the parts of a Word document are readable. Those with macros are refused.
  if (
    startsWith(buffer, 'PK\x03\x04') &&
    buffer.includes('word/document.xml') &&
    !buffer.includes('vbaProject')
  ) {
    return 'DOCX';
  }
  return null;
}

const isControl = (sign) => sign < ' ' || sign === '\u007f';
/** Only for people to recognise the file. It is saved under another name. */
const cleanName = (name) =>
  [...(name.split(/[/\\]/).at(-1) ?? '')]
    .filter((sign) => !isControl(sign))
    .join('')
    .trim()
    .slice(-200) || 'file';

/**
 * field: from the version of the form. owner: { enquiryId } or { applicationId }. extra: more to save
 * with the file.
 */
export async function saveFile(file, field, owner, extra) {
  if (!file) throw new AppError(400, 'NO_FILE', 'Choose a file');
  const type = detectFileType(file.buffer);
  if (!field.fileTypes.includes(type)) {
    throw new AppError(
      415,
      'UNSUPPORTED_FILE_TYPE',
      `Choose a file of this type: ${field.fileTypes.join(', ')}`,
    );
  }
  if (field.maxSizeMb && file.size > field.maxSizeMb * MB) {
    throw new AppError(413, 'FILE_TOO_LARGE', `Files can be up to ${field.maxSizeMb} MB`);
  }
  if ((await repository.countFiles(owner)) >= MAX_FILES) {
    throw new AppError(409, 'TOO_MANY_FILES', 'Too many files were uploaded for this application');
  }
  const storedName = `${randomUUID()}.${type.toLowerCase()}`;
  const target = path.join(DIRECTORY, storedName);
  await mkdir(DIRECTORY, { recursive: true });
  await writeFile(target, file.buffer, { flag: 'wx' });
  try {
    const saved = await repository.createFile({
      ...owner,
      ...extra,
      fieldId: field.id,
      name: cleanName(file.originalname),
      storedName,
      size: file.size,
    });
    // Not awaited: tidying up must not delay anyone.
    deleteUnusedFiles().catch((error) =>
      console.error('Unused files were not deleted:', error.message),
    );
    return saved;
  } catch (error) {
    await rm(target, { force: true });
    throw error;
  }
}

/** Files that were never sent with an application, or were replaced, are not kept. */
export async function deleteUnusedFiles(now = Date.now()) {
  for (const { id, storedName } of await repository.findUnusedFiles(
    new Date(now - KEPT_UNUSED_MS),
  )) {
    if (await repository.deleteUnusedFile(id)) {
      await rm(path.join(DIRECTORY, storedName), { force: true });
    }
  }
}

export async function findDownload(applicationId, fileId) {
  const file = await repository.findApplicationFile(applicationId, fileId);
  if (!file) throw new AppError(404, 'NOT_FOUND', 'This file no longer exists');
  return { name: file.name, path: path.join(DIRECTORY, file.storedName) };
}
