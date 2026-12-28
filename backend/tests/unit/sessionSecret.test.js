import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadStoredSecret } from '../../src/config/sessionSecret.js';

let directory;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'globalwayz-'));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

it('creates a strong secret once and then reuses it', () => {
  const storage = path.join(directory, 'new-folder');
  const secret = loadStoredSecret(storage);

  expect(secret).toHaveLength(64);
  expect(loadStoredSecret(storage)).toBe(secret);
});

it('creates a different secret for each installation', () => {
  expect(loadStoredSecret(path.join(directory, 'a'))).not.toBe(
    loadStoredSecret(path.join(directory, 'b')),
  );
});

it('refuses a damaged secret file', async () => {
  await writeFile(path.join(directory, 'session-secret'), '');
  expect(() => loadStoredSecret(directory)).toThrow('not valid');
});
