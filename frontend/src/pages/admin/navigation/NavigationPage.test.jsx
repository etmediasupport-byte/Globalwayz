import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as service from '../../../services/navigationService.js';
import { ApiError } from '../../../utils/ApiError.js';
import { findItem, moveItem, newItem, placesFor, problemsById, reorder } from './menuTree.js';
import NavigationPage from './NavigationPage.jsx';

vi.mock('../../../services/navigationService.js');
configure({ asyncUtilTimeout: 4000 });

// jsdom does not implement dialogs.
HTMLDialogElement.prototype.showModal = function open() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};

const item = (id, label, extra) => ({ ...newItem(), id, label, url: '/x', ...extra });
const ITEMS = [
  item('top', 'How it works', { placement: 'TOP_BAR' }),
  item('group', 'Help', { type: 'GROUP', url: '', children: [item('faq', 'Questions')] }),
  item('contact', 'Contact', {}),
];
const record = (id, name, extra) => ({ id, name, navLabel: null, showInNav: true, isActive: true, ...extra });
const RECORDS = {
  categories: [record('c1', 'Educational', { parentId: null }), record('c2', 'School', { parentId: 'c1' })],
  services: [
    record('s1', 'Degree', { categoryId: 'c1', parentId: null, isPublished: true }),
    record('s2', 'Diploma', { categoryId: 'c1', parentId: null, isPublished: false }),
  ],
  countries: [record('u', 'UAE')],
  states: [],
};

function show() {
  const router = createMemoryRouter([
    { path: '/', element: <NavigationPage /> },
    { path: '/other', element: <p>Other page</p> },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.resetAllMocks();
  service.getSavedMenu.mockResolvedValue({ items: ITEMS, version: 3, defaultItems: [ITEMS[2]] });
  service.getMenuRecords.mockResolvedValue(RECORDS);
  service.previewMenu.mockResolvedValue({ items: [], hiddenIds: ['group'] });
});
afterEach(cleanup);

describe('menu tree', () => {
  const nameOf = ({ label }) => label;

  it('moves items between places', () => {
    expect(findItem(moveItem(ITEMS, 'contact', 'group'), 'group').children).toHaveLength(2);
    const out = moveItem(ITEMS, 'faq', 'TOP_BAR');
    expect(out.at(-1)).toMatchObject({ id: 'faq', placement: 'TOP_BAR' });
    expect(findItem(out, 'group').children).toEqual([]);
  });

  it('offers only places where it fits', () => {
    const names = (id) => placesFor(ITEMS, findItem(ITEMS, id), nameOf).map(({ id: place }) => place);
    expect(names('contact')).toEqual(['MAIN', 'TOP_BAR', 'group', 'faq']);
    expect(names('group')).toEqual(['MAIN', 'contact']);
    const deep = [item('a', 'a', { children: [item('b', 'b', { children: [item('c', 'c')] })] }), ITEMS[1]];
    expect(placesFor(deep, deep[1], nameOf).map(({ id }) => id)).toEqual(['MAIN', 'a', 'b']);
  });

  it('puts one area in order without touching the other', () => {
    const next = reorder(ITEMS, { placement: 'MAIN' }, 0, 1);
    expect(next.map(({ id }) => id)).toEqual(['top', 'contact', 'group']);
  });

  it('finds the item an error is about', () => {
    const details = [
      { field: 'body.items.1.children.0.url', message: 'A' },
      { field: 'body.items.2.label', message: 'B' },
      { field: 'body.items', message: 'C' },
    ];
    expect(problemsById(ITEMS, details)).toEqual({
      faq: { url: 'A' },
      contact: { label: 'B' },
      menu: { label: 'C' },
    });
  });
});

describe('Navigation Management', () => {
  it('changes, hides and adds items, and saves them together', async () => {
    show();
    expect(await screen.findByText('Nothing to show yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Contact' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add an item inside Help' }));
    fireEvent.change(screen.getByLabelText('What it shows'), { target: { value: 'SERVICE' } });
    const services = screen.getByLabelText('One service');
    expect(within(services).getByText('Diploma (Draft)')).toBeTruthy();
    fireEvent.change(services, { target: { value: 's1' } });
    expect(screen.getByRole('heading', { name: 'Degree' })).toBeTruthy();

    service.saveMenu.mockImplementation(async ({ items }) => ({ items, version: 4, defaultItems: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved')).toBeTruthy();
    const { items, version } = service.saveMenu.mock.calls[0][0];
    expect(version).toBe(3);
    expect(findItem(items, 'contact').isVisible).toBe(false);
    expect(findItem(items, 'group').children[1]).toMatchObject({ type: 'SERVICE', recordId: 's1' });
  });

  it('shows what is wrong at the item, and keeps the changes after a conflict', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Hide Contact' }));
    service.saveMenu.mockRejectedValueOnce(
      new ApiError({
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: [{ field: 'body.items.2.url', message: 'Enter a page' }],
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a page')).toBeTruthy();

    service.saveMenu.mockRejectedValueOnce(new ApiError({ message: 'x', code: 'CONFLICT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toContain('someone else');
    expect(screen.getByRole('button', { name: 'Show Contact' })).toBeTruthy();
  });

  it('asks before changes are lost', async () => {
    const router = show();
    fireEvent.click(await screen.findByRole('button', { name: 'Hide Contact' }));
    router.navigate('/other');
    expect(await screen.findByText('Your changes to the menus are lost.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(await screen.findByText('Other page')).toBeTruthy();
  });

  it('controls which records appear, under which label and in which order', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Services and places in the menus' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Services' }));
    fireEvent.click(screen.getByLabelText('Show Degree in the menus'));
    await waitFor(() =>
      expect(service.updateMenuRecord).toHaveBeenCalledWith('services', 's1', {
        showInNav: false,
        navLabel: '',
      }),
    );
    const label = screen.getByLabelText('Menu label of Diploma');
    fireEvent.change(label, { target: { value: 'Dip.' } });
    fireEvent.blur(label);
    await waitFor(() =>
      expect(service.updateMenuRecord).toHaveBeenLastCalledWith('services', 's2', {
        showInNav: true,
        navLabel: 'Dip.',
      }),
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag Degree' }), { key: 'ArrowDown' });
    await waitFor(() =>
      expect(service.reorderMenuRecords).toHaveBeenCalledWith('services', ['s2', 's1']),
    );
  });
});
