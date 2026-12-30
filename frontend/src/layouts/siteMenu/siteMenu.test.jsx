import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSiteMenu } from '../../services/navigationService.js';
import { PublicFooter } from '../PublicFooter.jsx';
import { PublicHeader } from '../PublicHeader.jsx';

vi.mock('../../services/navigationService.js');

const entry = (id, label, extra) => ({
  id,
  label,
  children: [],
  featured: [],
  placement: 'MAIN',
  isInFooter: false,
  ...extra,
});
const MENU = [
  entry('how', 'How it works', { to: '/#how', placement: 'TOP_BAR', isInFooter: true }),
  entry('docs', 'Documents', {
    isGroup: true,
    children: [
      entry('edu', 'Educational', {
        isGroup: true,
        children: [
          entry('degree', 'Degree', {
            to: '/legalization/degree',
            children: [entry('transcript', 'Transcript', { to: '/legalization/transcript' })],
          }),
        ],
      }),
      entry('personal', 'Personal', {
        isGroup: true,
        children: [entry('birth', 'Birth', { to: '/legalization/birth' })],
      }),
    ],
  }),
  entry('states', 'States', {
    isGroup: true,
    children: [entry('kerala', 'Kerala', { to: '/issued-in/kerala' })],
  }),
  entry('blog', 'Blog', { to: 'https://example.com/blog', isNewTab: true, isInFooter: true }),
];

async function show() {
  const page = (
    <>
      <PublicHeader />
      <main>Page</main>
      <PublicFooter />
    </>
  );
  const router = createMemoryRouter([{ path: '*', element: page }]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole('button', { name: 'Documents' });
  return router;
}
const top = (name) => screen.getByRole('button', { name });
const isOpen = (name) => top(name).getAttribute('aria-expanded') === 'true';
const link = (name) => screen.queryByRole('link', { name });

beforeEach(() => {
  getSiteMenu.mockResolvedValue(MENU);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('header menu', () => {
  it('opens with a click, and closes with another, outside, or on the next page', async () => {
    const router = await show();
    expect(link('Birth')).toBeNull();
    fireEvent.click(top('Documents'));
    expect(link('Birth').getAttribute('href')).toBe('/legalization/birth');

    fireEvent.click(top('States'));
    expect(isOpen('Documents')).toBe(false);
    fireEvent.click(top('States'));
    expect(isOpen('States')).toBe(false);

    fireEvent.click(top('States'));
    fireEvent.pointerDown(link('Kerala'));
    expect(isOpen('States')).toBe(true);
    fireEvent.pointerDown(screen.getByText('Page'));
    expect(isOpen('States')).toBe(false);

    fireEvent.click(top('States'));
    fireEvent.click(link('Kerala'));
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/issued-in/kerala'));
    expect(isOpen('States')).toBe(false);
    expect(top('States').dataset.current).toBe('true');
  });

  it('opens nested services in place', async () => {
    await show();
    fireEvent.click(top('Documents'));
    expect(link('Transcript')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More under Degree' }));
    expect(link('Transcript')).toBeTruthy();
  });

  it('opens while the mouse is over it, and a click keeps it open', async () => {
    await show();
    vi.useFakeTimers();
    const wait = (time) => act(() => vi.advanceTimersByTime(time));
    const mouse = { pointerType: 'mouse' };
    const item = (name) => top(name).parentElement;

    fireEvent.pointerEnter(item('Documents'), { pointerType: 'touch' });
    wait(1000);
    expect(isOpen('Documents')).toBe(false);

    fireEvent.pointerEnter(item('Documents'), mouse);
    expect(isOpen('Documents')).toBe(false);
    wait(200);
    expect(isOpen('Documents')).toBe(true);
    fireEvent.pointerLeave(item('Documents'), mouse);
    wait(100);
    fireEvent.pointerEnter(item('Documents'), mouse);
    wait(1000);
    expect(isOpen('Documents')).toBe(true);
    fireEvent.pointerLeave(item('Documents'), mouse);
    wait(300);
    expect(isOpen('Documents')).toBe(false);

    fireEvent.pointerEnter(item('Documents'), mouse);
    wait(200);
    fireEvent.click(top('Documents'));
    fireEvent.pointerLeave(item('Documents'), mouse);
    wait(1000);
    expect(isOpen('Documents')).toBe(true);
  });

  it('works with the keyboard', async () => {
    await show();
    const press = (key) => fireEvent.keyDown(document.activeElement, { key });
    const focused = () =>
      document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent;

    top('Documents').focus();
    press('ArrowRight');
    expect(focused()).toBe('States');
    press('End');
    expect(focused()).toBe('Blog');
    press('ArrowRight');
    expect(focused()).toBe('Documents');

    press('ArrowDown');
    expect(isOpen('Documents')).toBe(true);
    expect(focused()).toBe('Degree');
    press('End');
    expect(focused()).toBe('Birth');
    press('ArrowDown');
    expect(focused()).toBe('Documents');
    press('ArrowDown');
    press('End');
    press('ArrowUp');
    expect(focused()).toBe('More under Degree');
    press('Escape');
    expect(isOpen('Documents')).toBe(false);
    expect(focused()).toBe('Documents');

    press('ArrowDown');
    act(() => screen.getAllByRole('link', { name: 'Log in' })[0].focus());
    expect(isOpen('Documents')).toBe(false);
  });

  it('opens other websites as ordinary links', async () => {
    await show();
    const blog = screen.getAllByRole('link', { name: 'Blog' });
    expect(blog).toHaveLength(2);
    expect(blog[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(blog[0].getAttribute('target')).toBe('_blank');
  });

  it('is an accordion on small screens', async () => {
    await show();
    fireEvent.click(top('Open menu'));
    const menu = within(document.getElementById('mobile-menu'));
    expect(menu.queryByRole('link', { name: 'Birth' })).toBeNull();
    fireEvent.click(menu.getByRole('button', { name: 'Documents' }));
    fireEvent.click(menu.getByRole('button', { name: 'Personal' }));
    expect(menu.getByRole('link', { name: 'Birth' })).toBeTruthy();
    expect(menu.getByRole('link', { name: 'How it works' })).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(document.getElementById('mobile-menu')).toBeNull();
    expect(document.activeElement).toBe(top('Open menu'));

    fireEvent.click(top('Open menu'));
    fireEvent.pointerDown(screen.getByText('Page'));
    expect(document.getElementById('mobile-menu')).toBeNull();
  });

  it('keeps the visa links when the menus cannot be loaded', async () => {
    getSiteMenu.mockImplementation(async () => {
      throw new Error('offline');
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createMemoryRouter([{ path: '*', element: <PublicHeader /> }]);
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    await vi.waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByRole('link', { name: 'Travel partners' })).toBeTruthy();
  });
});
