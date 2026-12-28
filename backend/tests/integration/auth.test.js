import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_ACCESS_SECRET = 'test-secret-that-is-at-least-32-characters';
});
vi.mock('../../src/modules/auth/auth.repository.js');

const { createApp } = await import('../../src/app.js');
const repository = await import('../../src/modules/auth/auth.repository.js');
const { hashPassword } = await import('../../src/modules/auth/auth.service.js');

const credentials = { email: 'admin@example.com', password: 'correct horse battery' };
const passwordHash = await hashPassword(credentials.password);
let user;

beforeEach(() => {
  user = {
    id: 'user-1',
    email: credentials.email,
    role: 'SUPER_ADMIN',
    isActive: true,
    sessionVersion: 0,
    passwordHash,
  };
  repository.findUserByEmail.mockImplementation(async (email) =>
    email === user.email ? user : null,
  );
  repository.findUserById.mockImplementation(async (id) => (id === user.id ? user : null));
});

const signIn = (agent, body = credentials) => agent.post('/api/v1/auth/login').send(body);

describe('authentication', () => {
  it('signs in with an HTTP-only cookie and never returns the hash', async () => {
    const agent = request.agent(createApp());
    const response = await signIn(agent, { ...credentials, email: ' ADMIN@example.com ' });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: 'user-1',
      email: credentials.email,
      role: 'SUPER_ADMIN',
    });
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/);
    expect((await agent.get('/api/v1/auth/session')).body.user.role).toBe('SUPER_ADMIN');
  });

  it('gives the same answer for a wrong password, unknown email and disabled user', async () => {
    const app = createApp();
    const wrong = await signIn(request(app), { ...credentials, password: 'wrong' });
    const unknown = await signIn(request(app), { ...credentials, email: 'no@example.com' });
    user.isActive = false;
    const disabled = await signIn(request(app));

    for (const response of [wrong, unknown, disabled]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual(wrong.body);
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('ends the session on logout', async () => {
    const agent = request.agent(createApp());
    await signIn(agent);
    await agent.post('/api/v1/auth/logout');
    expect((await agent.get('/api/v1/auth/session')).body.user).toBeNull();
  });

  it('rejects sessions that were revoked or tampered with', async () => {
    const agent = request.agent(createApp());
    await signIn(agent);
    user.sessionVersion = 1;
    expect((await agent.get('/api/v1/auth/session')).body.user).toBeNull();

    const forged = await request(createApp())
      .get('/api/v1/auth/session')
      .set('Cookie', 'gw_session=not.a.token');
    expect(forged.body.user).toBeNull();
  });

  // Last: it uses up the sign-in allowance shared by this file.
  it('blocks repeated failed attempts', async () => {
    const app = createApp();
    let response;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await signIn(request(app), { email: 'invalid', password: 'x' });
    }
    expect(response.status).toBe(429);
  });
});
