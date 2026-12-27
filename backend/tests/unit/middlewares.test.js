import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ROLES } from '../../src/constants/roles.js';
import { authenticate } from '../../src/middlewares/authenticate.js';
import { authorizeRoles, requirePermissions } from '../../src/middlewares/authorize.js';
import { errorHandler } from '../../src/middlewares/errorHandler.js';
import { validate } from '../../src/middlewares/validate.js';

function appWith(...handlers) {
  const app = express();
  app.use(express.json());
  app.post('/', ...handlers, (req, res) => res.json(req.validated ?? { ok: true }));
  app.use(errorHandler);
  return app;
}

const signIn = (user) => (req, res, next) => {
  req.user = user;
  next();
};

afterEach(() => vi.restoreAllMocks());

describe('authentication and authorization', () => {
  it('rejects every request until authentication is implemented', async () => {
    expect((await request(appWith(authenticate)).post('/')).status).toBe(401);
  });

  it.each([
    [undefined, 401],
    [{ role: ROLES.CUSTOMER }, 403],
    [{ role: ROLES.STAFF }, 200],
  ])('authorizeRoles(STAFF) with user %o returns %i', async (user, status) => {
    const app = appWith(signIn(user), authorizeRoles(ROLES.STAFF));
    expect((await request(app).post('/')).status).toBe(status);
  });

  it.each([
    [undefined, 401],
    [{ permissions: ['orders.read'] }, 403],
    [{ permissions: ['orders.read', 'orders.update'] }, 200],
  ])('requirePermissions with user %o returns %i', async (user, status) => {
    const app = appWith(signIn(user), requirePermissions('orders.read', 'orders.update'));
    expect((await request(app).post('/')).status).toBe(status);
  });
});

describe('validate', () => {
  const app = appWith(validate({ body: z.object({ name: z.string().trim() }) }));

  it('exposes parsed input without unknown keys', async () => {
    const response = await request(app).post('/').send({ name: ' A ', role: 'SUPER_ADMIN' });
    expect(response.body).toEqual({ body: { name: 'A' } });
  });

  it('returns field-level errors', async () => {
    const response = await request(app).post('/').send({});
    expect(response.status).toBe(422);
    expect(response.body.details[0].field).toBe('body.name');
  });
});

describe('errorHandler', () => {
  it('does not leak unexpected error messages', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = appWith(() => {
      throw new Error('secret connection string');
    });
    const response = await request(app).post('/');

    expect(response.status).toBe(500);
    expect(response.text).not.toContain('secret');
  });
});
