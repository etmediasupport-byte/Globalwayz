import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { AuthContext } from '../context/authContext.js';
import { routes } from './routes.jsx';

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

  it.each(DASHBOARDS)('%s denies every role except %s', async (path, allowedRole) => {
    for (const role of Object.values(ROLES).filter((item) => item !== allowedRole)) {
      renderAt(path, role);
      expect(await heading('Access denied')).toBeTruthy();
      cleanup();
    }
  });
});
