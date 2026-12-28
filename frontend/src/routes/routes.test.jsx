import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { getAdminOverview } from '../services/analyticsService.js';
import { AuthContext } from '../context/authContext.js';
import { routes } from './routes.jsx';

vi.mock('../services/analyticsService.js', () => ({ getAdminOverview: vi.fn() }));

const EMPTY_OVERVIEW = {
  accounts: { SUPER_ADMIN: 1, STAFF: 0, TRAVEL_PARTNER: 0, CUSTOMER: 0 },
  attention: {
    partnerApprovals: 0,
    documentsToCheck: 0,
    unassignedApplications: 0,
    refundRequests: 0,
  },
  pipeline: { started: 0, collecting: 0, checking: 0, submitted: 0, decided: 0 },
  thisMonth: { received: 0, approved: 0, collected: 0 },
  dailyApplications: [],
  recentApplications: [],
};

// Pages load on demand, and the first import of a large one can take over a second.
configure({ asyncUtilTimeout: 4000 });

// jsdom does not implement scrolling.
beforeAll(() => vi.stubGlobal('scrollTo', vi.fn()));

function renderAt(path, role, auth) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ user: role ? { role } : null, isLoading: false, ...auth }}>
        <RouterProvider router={router} />
      </AuthContext>
    </QueryClientProvider>,
  );
}

const heading = (name) => screen.findByRole('heading', { name });

const DASHBOARDS = [
  ['/admin', ROLES.SUPER_ADMIN, 'Super Admin Dashboard'],
  ['/partner', ROLES.TRAVEL_PARTNER, 'Travel Partner Dashboard'],
  ['/customer', ROLES.CUSTOMER, 'Customer Dashboard'],
  ['/staff', ROLES.STAFF, 'Staff Dashboard'],
];

beforeEach(() => getAdminOverview.mockResolvedValue(EMPTY_OVERVIEW));
afterEach(cleanup);

describe('routes', () => {
  it.each([
    ['/login', 'Login'],
    ['/register', 'Registration'],
    ['/unauthorized', 'Access denied'],
    ['/does-not-exist', 'Page not found'],
  ])('%s renders "%s"', async (path, title) => {
    renderAt(path);
    expect(await heading(title)).toBeTruthy();
  });

  it('updates the document list when another visa type is chosen', async () => {
    renderAt('/');
    expect(await screen.findByText('Hotel bookings')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Student' }));

    expect(await heading('Student visa')).toBeTruthy();
    expect(screen.getByText('Admission letter')).toBeTruthy();
    expect(screen.queryByText('Hotel bookings')).toBeNull();
  });

  it.each(DASHBOARDS)('%s renders for %s', async (path, role, title) => {
    renderAt(path, role);
    expect(await heading(title)).toBeTruthy();
  });

  it.each(DASHBOARDS.slice(1))('%s redirects signed-out visitors to login', async (path) => {
    renderAt(path);
    expect(await heading('Login')).toBeTruthy();
  });

  it('/admin shows its own sign-in form and reports a failed attempt', async () => {
    const login = vi.fn().mockRejectedValue(new Error('The email or password is incorrect'));
    renderAt('/admin', null, { login });
    expect(await heading('Admin sign in')).toBeTruthy();

    const credentials = { email: 'admin@example.com', password: 'wrong' };
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: credentials.email } });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: credentials.password },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(login).toHaveBeenCalledWith(credentials);
  });

  it('summarises the work waiting for the admin', async () => {
    renderAt('/admin', ROLES.SUPER_ADMIN);
    expect(await heading('Nothing is waiting for you')).toBeTruthy();
    cleanup();

    getAdminOverview.mockResolvedValue({
      ...EMPTY_OVERVIEW,
      attention: { ...EMPTY_OVERVIEW.attention, documentsToCheck: 3, refundRequests: 1 },
    });
    renderAt('/admin', ROLES.SUPER_ADMIN);
    expect(await heading('4 things need your attention')).toBeTruthy();
  });

  it.each([
    ['/admin/applications', 'Applications'],
    ['/admin/settings', 'Settings'],
    ['/admin/unknown', 'Page not found'],
  ])('%s renders "%s" for the admin only', async (path, title) => {
    renderAt(path, ROLES.SUPER_ADMIN);
    expect(await heading(title)).toBeTruthy();
    cleanup();

    renderAt(path, ROLES.STAFF);
    expect(await heading('Access denied')).toBeTruthy();
  });

  it.each(DASHBOARDS)('%s denies every role except %s', async (path, allowedRole) => {
    for (const role of Object.values(ROLES).filter((item) => item !== allowedRole)) {
      renderAt(path, role);
      expect(await heading('Access denied')).toBeTruthy();
      cleanup();
    }
  });
});
