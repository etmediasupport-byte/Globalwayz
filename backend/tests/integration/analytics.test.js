import request from 'supertest';
import { expect, it, vi } from 'vitest';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/analytics/analytics.repository.js', () => ({
  countActiveUsersByRole: async () => ({ SUPER_ADMIN: 1, CUSTOMER: 3 }),
  countWaitingLegalization: async () => ({ enquiries: 2, applications: 5 }),
}));

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');

it.each([
  [null, 401],
  [{ role: 'CUSTOMER' }, 403],
  [{ role: 'STAFF' }, 403],
  [{ role: 'TRAVEL_PARTNER' }, 403],
  [{ role: 'SUPER_ADMIN' }, 200],
])('admin overview for %o returns %i', async (user, status) => {
  getSessionUser.mockResolvedValue(user);
  const response = await request(createApp()).get('/api/v1/analytics/admin-overview');

  expect(response.status).toBe(status);
  if (status === 200) {
    expect(response.body.overview.attention.apostilleApplications).toBe(5);
    expect(response.body.overview.accounts).toEqual({
      SUPER_ADMIN: 1,
      STAFF: 0,
      TRAVEL_PARTNER: 0,
      CUSTOMER: 3,
    });
  } else {
    expect(response.body.overview).toBeUndefined();
  }
});
