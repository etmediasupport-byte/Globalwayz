import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { AuthContext } from '../context/authContext.js';
import { routes } from './routes.jsx';

// jsdom does not implement scrolling.
beforeAll(() => vi.stubGlobal('scrollTo', vi.fn()));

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
