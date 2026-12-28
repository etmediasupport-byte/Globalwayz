import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { env } from './env.js';

const MIN_LENGTH = 32;

/** Reads the secret stored in a private directory, creating a random one on first use. */
export function loadStoredSecret(directory) {
  const file = path.join(directory, 'session-secret');
  mkdirSync(directory, { recursive: true, mode: 0o700 });

  try {
    // "wx" never overwrites, so existing sessions survive restarts and deployments.
    writeFileSync(file, randomBytes(48).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }

  const secret = readFileSync(file, 'utf8').trim();
  if (secret.length < MIN_LENGTH) throw new Error(`The session secret in ${file} is not valid`);
  return secret;
}

let cachedSecret;

/** Signs session tokens. JWT_ACCESS_SECRET takes priority over the stored secret. */
export function getSessionSecret() {
  cachedSecret ??= env.JWT_ACCESS_SECRET ?? loadStoredSecret(env.STORAGE_ROOT);
  return cachedSecret;
}
