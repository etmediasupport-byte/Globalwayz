import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as service from '../../../services/legalizationService.js';
import { FormPreview } from './FormPreview.jsx';
import LegalizationAdminPage from './LegalizationAdminPage.jsx';

vi.mock('../../../services/legalizationService.js');

const option = (id, label, extra) => ({
  id, optionListId: 'l1', optionList: { name: 'Purposes' }, label, value: id, description: null,
  extraFee: '0', extraFeePer: 'APPLICATION', currency: 'INR', sortOrder: 0, isActive: true,
  services: [], countries: [], states: [], dependsOn: [], ...extra,
});
const [STUDY, JOB] = [
  option('study', 'Study'),
  option('job', 'Job', { extraFee: '250', countries: [{ id: 'uae', name: 'UAE' }] }),
];

beforeEach(() => {
  vi.resetAllMocks();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  service.listItems.mockResolvedValue({ items: [STUDY, JOB], total: 2, page: 1, pageCount: 1 });
  service.saveItem.mockResolvedValue({});
  service.getReferences.mockResolvedValue({
    services: [{ id: 's1', name: 'Degree', isActive: true }],
    categories: [], states: [], cities: [], visaCategories: [], processingOptions: [],
    translationOptions: [], languages: [],
    countries: [{ id: 'uae', name: 'UAE', isActive: true }, { id: 'in', name: 'India', isActive: true }],
    optionLists: [
      { id: 'l1', name: 'Purposes', key: 'APPLICATION_PURPOSE', description: null },
      { id: 'l2', name: 'Delivery', key: 'DELIVERY_METHOD', description: null },
    ],
    options: [
      { id: 'job', optionListId: 'l1', name: 'Purposes: Job', isActive: true },
      { id: 'courier', optionListId: 'l2', name: 'Delivery: Courier', isActive: true },
    ],
  });
});
afterEach(cleanup);

function show(element, path = '/') {
  const router = createMemoryRouter([{ path: '/:page?', element }], { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
async function click(name) {
  await waitFor(() => expect(screen.getByRole('button', { name }).disabled).toBe(false));
  fireEvent.click(screen.getByRole('button', { name }));
}

it('manages the options of the chosen group', async () => {
  show(<LegalizationAdminPage />, '/master-data');
  await click('Purposes');
  await waitFor(() =>
    expect(service.listItems.mock.lastCall.slice(0, 2)).toMatchObject(['options', { parentId: 'l1' }]),
  );
  await screen.findByRole('button', { name: 'Edit Job' });
  await click('Edit Job');
  const dialog = within(screen.getByRole('dialog'));
  // Only options of other groups can be waited for.
  const depends = within(dialog.getByRole('group', { name: /^Depends on/ }));
  expect(depends.queryByRole('checkbox', { name: 'Purposes: Job' })).toBeNull();
  fireEvent.click(depends.getByRole('checkbox', { name: 'Delivery: Courier' }));
  await click('Save');
  await waitFor(() => expect(service.saveItem).toHaveBeenCalled());
  expect(service.saveItem.mock.lastCall).toMatchObject([
    'options',
    'job',
    { optionListId: 'l1', value: 'job', countryIds: ['uae'], dependsOnIds: ['courier'], extraFee: '250' },
  ]);
});

it('changes the order', async () => {
  show(<LegalizationAdminPage />, '/master-data?group=l1');
  await screen.findByRole('button', { name: 'Edit Job' });
  await click('Change order');
  await click('Move Job up');
  expect(screen.getByText('Job is now number 1 of 2')).toBeTruthy();
  await click('Save order');
  await waitFor(() => expect(service.reorderItems).toHaveBeenCalledWith('options', ['job', 'study']));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('changes the options of a form after the other choices', async () => {
  const field = { type: 'SELECT', serviceId: null, isRequired: false };
  service.getFormFields.mockResolvedValue([
    { ...field, id: 'f1', label: 'Purpose', options: [
      { id: 'study', label: 'Study' },
      { id: 'job', label: 'Job', countryIds: ['uae'], description: 'For a contract' },
    ] },
    { ...field, id: 'f2', label: 'Delivery', options: [
      { id: 'courier', label: 'Courier', dependsOn: ['job'], extraFee: '250', extraFeePer: 'APPLICATION', currency: 'INR' },
    ] },
  ]);
  show(<FormPreview />);
  const choose = (label, value) =>
    fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
  await screen.findByLabelText(/^Purpose/);
  expect(screen.queryByRole('option', { name: 'Job' })).toBeNull();
  expect(screen.queryByLabelText(/^Delivery/)).toBeNull();

  await screen.findAllByRole('option', { name: 'UAE' });
  choose('Destination country', 'uae');
  choose('Purpose', 'job');
  expect(screen.getByText('For a contract')).toBeTruthy();
  expect(screen.getByRole('option', { name: /^Courier \(\+₹250.* per application\)$/ })).toBeTruthy();

  choose('Destination country', 'in');
  expect(screen.queryByLabelText(/^Delivery/)).toBeNull();
});
