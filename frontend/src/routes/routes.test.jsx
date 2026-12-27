import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { AuthContext } from '../context/authContext.js';
import { getHealth } from '../services/healthService.js';
import { routes } from './routes.jsx';

vi.mock('../services/healthService.js', () => ({ getHealth: vi.fn() }));

function renderAt(path, role) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ user: role ? { role } : null, isLoading: false }}>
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

  it('shows the API status on the home page', async () => {
    getHealth.mockResolvedValue({ message: 'Globalwayz API is running', status: 'healthy' });
    renderAt('/');
    expect(await screen.findByText('Globalwayz API is running (healthy)')).toBeTruthy();
  });

  it.each(DASHBOARDS)('%s renders for %s', async (path, role, title) => {
    renderAt(path, role);
    expect(await heading(title)).toBeTruthy();
  });

  it.each(DASHBOARDS)('%s redirects signed-out visitors to login', async (path) => {
    renderAt(path);
    expect(await heading('Login')).toBeTruthy();
  });

  it.each(DASHBOARDS)('%s denies every role except %s', async (path, allowedRole) => {
    for (const role of Object.values(ROLES).filter((item) => item !== allowedRole)) {
      renderAt(path, role);
      expect(await heading('Access denied')).toBeTruthy();
      cleanup();
    }
  });
});
