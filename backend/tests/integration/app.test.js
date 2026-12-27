import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';

const app = createApp();

describe('API', () => {
  it('returns the health payload', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: 'Globalwayz API is running',
      status: 'healthy',
    });
  });

  it('sets security headers and hides the framework', async () => {
    const { headers } = await request(app).get('/api/v1/health');

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  it('allows credentials only for configured origins', async () => {
    const [allowed] = env.CORS_ORIGINS;
    const accepted = await request(app).get('/api/v1/health').set('Origin', allowed);
    const rejected = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');

    expect(accepted.headers['access-control-allow-origin']).toBe(allowed);
    expect(accepted.headers['access-control-allow-credentials']).toBe('true');
    expect(rejected.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns a consistent 404', async () => {
    const response = await request(app).get('/api/v1/unknown');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, code: 'NOT_FOUND' });
  });

  it('returns 400 for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"broken"');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, code: 'BAD_REQUEST' });
  });
});
