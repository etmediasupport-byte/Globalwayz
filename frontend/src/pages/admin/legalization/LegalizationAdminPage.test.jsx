import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LEGALIZATION_PAGES } from '../../../constants/legalizationPages.js';
import * as service from '../../../services/legalizationService.js';
import LegalizationAdminPage from './LegalizationAdminPage.jsx';

vi.mock('../../../services/legalizationService.js');

const CATEGORY = {
  id: 'c1',
  name: 'Personal',
  description: null,
  parent: null,
  parentId: null,
  _count: { children: 0, services: 2 },
  sortOrder: 0,
  isActive: true,
  archivedAt: null,
  updatedAt: '2026-12-28T10:00:00Z',
};
const page = (...items) => ({ items, total: items.length, page: 1, pageCount: 1 });

beforeEach(() => {
  // jsdom does not implement modal dialogs.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  service.listItems.mockResolvedValue(page(CATEGORY));
  service.getStatistics.mockResolvedValue({});
  service.getEmailStatus.mockResolvedValue(false);
  service.getFormFields.mockResolvedValue([
    {
      id: 'f1',
      serviceId: 's1',
      type: 'TEXT',
      label: 'Name on document',
      isRequired: true,
      options: [],
    },
  ]);
  service.getReferences.mockResolvedValue({
    services: [
      { id: 's1', name: 'Apostille' },
      { id: 's2', name: 'Attestation' },
    ],
    categories: [
      { id: 'c1', name: 'Personal', label: 'Personal', parentId: null },
      { id: 'c2', name: 'Personal › Civil', label: 'Civil', parentId: 'c1' },
    ],
    countries: [
      { id: 'k1', name: 'France', isActive: true },
      { id: 'k2', name: 'Peru', isActive: false },
    ],
    states: [],
    cities: [],
    visaCategories: [],
    processingTimes: [],
    translationOptions: [],
    optionLists: [{ id: 'l1', name: 'Copies' }],
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function open(path) {
  const router = createMemoryRouter(
    [{ path: '/admin/legalization/:page?/:itemId?', element: <LegalizationAdminPage /> }],
    { initialEntries: [`/admin/legalization/${path}`] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function click(name) {
  await screen.findByRole('button', { name });
  await waitFor(() => expect(screen.getByRole('button', { name }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name }));
}
const type = (label, value) =>
  fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(label), { target: { value } });

it.each(LEGALIZATION_PAGES.flatMap(({ path, label, tabs }) => tabs.map((tab) => [path, tab, label])))(
  'opens "%s", tab "%s"',
  async (path, tab, label) => {
    service.listItems.mockResolvedValue(page());
    open(`${path}?tab=${tab}`);
    expect(await screen.findByRole('heading', { level: 1, name: label })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  },
);

it('shows the server’s message beside the input, then saves', async () => {
  service.saveItem.mockRejectedValueOnce(
    Object.assign(new Error('Validation failed'), {
      details: [{ field: 'body.name', message: 'This is required' }],
    }),
  );
  open('service-categories');
  await click('Edit Personal');
  type('Name', '');
  await click('Save');
  expect(await screen.findByText('This is required')).toBeTruthy();

  service.saveItem.mockResolvedValueOnce({});
  type('Name', 'Family');
  await click('Save');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(service.saveItem).toHaveBeenLastCalledWith(
    'categories',
    'c1',
    expect.objectContaining({ name: 'Family', isActive: true }),
  );
});

it('duplicates an item as a new, inactive one', async () => {
  open('service-categories');
  await click('Duplicate Personal');
  await click('Save');
  await waitFor(() =>
    expect(service.saveItem).toHaveBeenCalledWith(
      'categories',
      null,
      expect.objectContaining({ name: 'Personal copy', isActive: false }),
    ),
  );
});

it('changes the status, views and archives', async () => {
  open('service-categories');
  await click('Deactivate Personal');
  await waitFor(() => expect(service.setItemStatus).toHaveBeenCalledWith('categories', 'c1', false));
  await click('View Personal');
  expect(within(screen.getByRole('dialog')).getByText('Personal')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  await click('Archive Personal');
  await waitFor(() =>
    expect(service.setItemArchived).toHaveBeenCalledWith('categories', 'c1', true),
  );
});

it('deletes only archived items, after confirmation', async () => {
  open('service-categories');
  await screen.findByRole('button', { name: 'Archive Personal' });
  expect(screen.queryByRole('button', { name: 'Delete Personal' })).toBeNull();
  cleanup();

  service.listItems.mockResolvedValue(page({ ...CATEGORY, isActive: false, archivedAt: 'x' }));
  open('service-categories');
  await click('Delete Personal');
  expect(service.deleteItem).not.toHaveBeenCalled();
  await click('Delete');
  await waitFor(() => expect(service.deleteItem).toHaveBeenCalledWith('categories', 'c1'));
});

it('publishes the ticked services together', async () => {
  service.listItems.mockResolvedValue(
    page({ ...CATEGORY, name: 'Passport', category: { name: 'Personal' }, type: 'APOSTILLE' }),
  );
  open('services');
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Select Passport' }));
  await click('Publish');
  await waitFor(() =>
    expect(service.changeItems).toHaveBeenCalledWith('services', ['c1'], 'publish'),
  );
});

it('creates a service in a subcategory, available in chosen countries', async () => {
  service.saveItem.mockResolvedValue({ id: 'new-id' });
  service.getItem.mockReturnValue(new Promise(() => {}));
  open('services/new');
  fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'Passport' } });
  fireEvent.change(screen.getByLabelText('Parent category'), { target: { value: 'c1' } });
  fireEvent.change(await screen.findByLabelText(/^Subcategory/), { target: { value: 'c2' } });
  expect(screen.queryByRole('checkbox', { name: 'Peru' })).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'France' }));
  fireEvent.click(screen.getByRole('radio', { name: 'globe' }));
  await click('Save');
  await waitFor(() =>
    expect(service.saveItem).toHaveBeenCalledWith(
      'services',
      null,
      expect.objectContaining({
        name: 'Passport',
        categoryId: 'c2',
        countryIds: ['k1'],
        icon: 'globe',
        isPublished: false,
        isActive: true,
      }),
    ),
  );
});

it('asks for the fields of the chosen service when adding an application', async () => {
  service.listItems.mockResolvedValue(page());
  service.saveItem.mockResolvedValue({ reference: 'GWL-000001' });
  open('applications');
  await click('Add application');
  await screen.findByLabelText('Customer name');
  expect(screen.queryByLabelText('Name on document')).toBeNull();

  type('Service', 's1');
  await screen.findByLabelText('Name on document');
  type('Name on document', 'Asha');
  await click('Save');
  await waitFor(() =>
    expect(service.saveItem).toHaveBeenCalledWith(
      'applications',
      undefined,
      expect.objectContaining({ serviceId: 's1', answers: { f1: 'Asha' } }),
    ),
  );
});

it('adds an update to a tracked application', async () => {
  service.getApplication.mockResolvedValue({
    id: 'a1',
    reference: 'GWL-000001',
    customerName: 'Asha',
    service: { name: 'Apostille' },
    answers: [],
    total: null,
    status: 'PENDING',
    archivedAt: null,
    createdAt: '2026-12-28T10:00:00Z',
    events: [
      {
        id: 'e1',
        status: 'PENDING',
        note: 'Application created',
        createdAt: '2026-12-28T10:00:00Z',
        createdBy: null,
      },
    ],
  });
  open('tracking?application=a1');
  expect(await screen.findByText('Application created')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'COMPLETED' } });
  await click('Save');
  await waitFor(() =>
    expect(service.addApplicationEvent).toHaveBeenCalledWith('a1', {
      status: 'COMPLETED',
      note: '',
    }),
  );
});

it('says when emails cannot be sent', async () => {
  service.listItems.mockResolvedValue(page());
  open('notifications');
  expect(await screen.findByText('No emails are being sent.')).toBeTruthy();
});
