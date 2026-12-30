import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { serveFrontend } from '../../src/middlewares/serveFrontend.js';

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

  it('says with its status when a page of the database does not exist', async () => {
    const strict = express().use(
      serveFrontend(directory, { getPageMeta: async (page) => (page === '/gone' ? null : undefined) }),
    );
    const open = (url) => request(strict).get(url).set('Accept', 'text/html');
    const gone = await open('/gone');
    expect(gone.status).toBe(404);
    expect(gone.text).toContain('id="root"');
    expect((await open('/login')).status).toBe(200);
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
