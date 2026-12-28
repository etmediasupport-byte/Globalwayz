import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';

let directory;
let app;

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'globalwayz-'));
  await mkdir(path.join(directory, 'assets'));
  await writeFile(path.join(directory, 'index.html'), '<div id="root"></div>');
  await writeFile(path.join(directory, 'assets', 'app.js'), 'true');
  app = createApp({ frontendDirectory: directory });
});

afterAll(() => rm(directory, { recursive: true, force: true }));

describe('frontend hosting', () => {
  it.each(['/', '/login', '/admin/orders/1'])('serves the React app at %s', async (url) => {
    const response = await request(app).get(url).set('Accept', 'text/html');

    expect(response.status).toBe(200);
    expect(response.text).toContain('id="root"');
    expect(response.headers['cache-control']).toBe('no-cache');
  });

  it('caches hashed assets permanently', async () => {
    const response = await request(app).get('/assets/app.js');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it.each(['/assets/missing.js', '/api/v1/unknown', '/api/unknown'])(
    'returns a JSON 404 for %s instead of the page',
    async (url) => {
      const response = await request(app).get(url).set('Accept', 'text/html');

      expect(response.status).toBe(404);
      expect(response.body.code).toBe('NOT_FOUND');
    },
  );
});
