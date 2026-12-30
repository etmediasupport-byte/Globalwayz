import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LEGALIZATION_PAGES } from '../../../constants/legalizationPages.js';
import * as service from '../../../services/legalizationService.js';
import * as casesService from '../../../services/casesService.js';
import * as cmsService from '../../../services/cmsService.js';
import LegalizationAdminPage from './LegalizationAdminPage.jsx';

vi.mock('../../../services/legalizationService.js');
vi.mock('../../../services/cmsService.js');
vi.mock('../../../services/casesService.js');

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
  casesService.listCases.mockResolvedValue(page());
  cmsService.listPages.mockResolvedValue(page());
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
    statuses: [],
    staff: [],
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
    processingOptions: [
      { id: 'p1', name: 'Normal', isActive: true, isForAllServices: true, times: [] },
      { id: 'p2', name: 'Express', isActive: true, isForAllServices: false, times: [] },
    ],
    translationOptions: [],
    languages: [],
    options: [
      { id: 'o1', optionListId: 'l1', name: 'Copies: Two', isActive: true },
      { id: 'o2', optionListId: 'l2', name: 'Delivery: Courier', isActive: true },
    ],
    optionLists: [
      { id: 'l1', name: 'Copies', key: null, description: null },
      { id: 'l2', name: 'Delivery', key: 'DELIVERY_METHOD', description: null },
    ],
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
  const destinations = within(screen.getByRole('group', { name: /^Destination countries/ }));
  expect(destinations.queryByRole('checkbox', { name: 'Peru' })).toBeNull();
  fireEvent.click(destinations.getByRole('checkbox', { name: 'France' }));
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
        originCountryIds: [],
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

it('says when emails cannot be sent', async () => {
  service.listItems.mockResolvedValue(page());
  open('notifications');
  expect(await screen.findByText('No emails are being sent.')).toBeTruthy();
});

const PLACES = {
  services: [{ id: 's1', name: 'Apostille', isActive: true }],
  categories: [],
  countries: [
    { id: 'uae', name: 'UAE', isActive: true },
    { id: 'in', name: 'India', isActive: true },
    { id: 'fr', name: 'France', isActive: true },
  ],
  states: [
    { id: 'kl', name: 'Kerala', countryId: 'in', isActive: true },
    { id: 'goa', name: 'Goa', countryId: 'in', isActive: true },
    { id: 'idf', name: 'Paris Region', countryId: 'fr', isActive: true },
  ],
  cities: [],
  visaCategories: [],
};
const MAPPING = {
  id: 'm1',
  serviceId: 's1',
  service: { name: 'Apostille', slug: 'apostille' },
  countryId: 'uae',
  country: { name: 'UAE', slug: 'uae' },
  originCountryId: 'in',
  originCountry: { name: 'India', slug: 'india' },
  stateId: 'kl',
  state: { name: 'Kerala', slug: 'kerala' },
  cityId: null,
  city: null,
  visaCategoryId: null,
  visaCategory: null,
  isActive: true,
  isPublished: true,
  hiddenBecause: 'UAE is inactive',
  archivedAt: null,
};
const MAPPING_NAME = 'Apostille for UAE, issued in Kerala, India';

it('maps services to places in bulk, dropping states of a country that was unticked', async () => {
  service.getReferences.mockResolvedValue(PLACES);
  service.listItems.mockResolvedValue(page());
  service.createMappings.mockResolvedValue({ created: 2, existing: 0 });
  open('service-mapping');
  await click('Map in bulk');
  const list = (name) => within(screen.getByRole('group', { name }));
  const tick = (group, name) => fireEvent.click(list(group).getByRole('checkbox', { name }));

  tick(/^Services/, 'Apostille');
  tick(/^Destination countries/, 'UAE');
  expect(screen.queryByRole('group', { name: /^Issuing states/ })).toBeNull();
  tick(/^Issuing countries/, 'India');
  tick(/^Issuing countries/, 'France');
  tick(/^Issuing states/, 'Paris Region, France');
  tick(/^Issuing countries/, 'France');
  await click('Select all issuing states');
  await click('Add combinations');
  await waitFor(() =>
    expect(service.createMappings).toHaveBeenCalledWith(
      expect.objectContaining({
        serviceIds: ['s1'],
        countryIds: ['uae'],
        originCountryIds: ['in'],
        stateIds: ['kl', 'goa'],
        isPublished: false,
      }),
    ),
  );
});

it('says why a combination is hidden, and duplicates it with its content', async () => {
  service.getReferences.mockResolvedValue(PLACES);
  service.listItems.mockResolvedValue(page(MAPPING));
  open('service-mapping');
  expect(await screen.findByText('UAE is inactive')).toBeTruthy();
  await click(`Duplicate ${MAPPING_NAME}`);
  type('Destination country', 'fr');
  type('Issuing country', 'fr');
  await click('Save');
  await waitFor(() =>
    expect(service.duplicateMapping).toHaveBeenCalledWith(
      'm1',
      // The state belonged to India, so it is not kept.
      expect.objectContaining({ countryId: 'fr', originCountryId: 'fr', stateId: '' }),
    ),
  );
  expect(service.saveItem).not.toHaveBeenCalled();
});

it('changes the content of one level of a combination', async () => {
  const none = { countryId: null, originCountryId: null, stateId: null };
  const kinds = ['heroes', 'prices', 'processing-times', 'documents', 'fields', 'sections', 'steps'];
  const counts = Object.fromEntries([...kinds, 'faqs', 'seo'].map((kind) => [kind, []]));
  service.getReferences.mockResolvedValue(PLACES);
  service.getItem.mockResolvedValue(MAPPING);
  service.listItems.mockResolvedValue(page());
  service.getContentLevels.mockResolvedValue({
    ...counts,
    faqs: [
      { ...none, count: 3 },
      { ...none, countryId: 'uae', count: 2 },
    ],
  });
  open('service-mapping/m1?tab=faqs');
  expect(await screen.findByRole('heading', { level: 1, name: MAPPING_NAME })).toBeTruthy();
  expect(await screen.findByText('Used in UAE', { selector: 'strong' })).toBeTruthy();
  expect(service.listItems).toHaveBeenLastCalledWith(
    'faqs',
    expect.objectContaining({ parentId: 's1', countryId: 'uae', stateId: 'kl' }),
    expect.anything(),
  );

  await click('Start from a copy of “Used in UAE”');
  await waitFor(() =>
    expect(service.copyContent).toHaveBeenCalledWith(
      'faqs',
      { serviceId: 's1', ...none, countryId: 'uae' },
      { serviceId: 's1', countryId: 'uae', originCountryId: 'in', stateId: 'kl' },
    ),
  );

  await click('Issued in Kerala (0)');
  await waitFor(() =>
    expect(service.listItems).toHaveBeenLastCalledWith(
      'faqs',
      expect.objectContaining({ countryId: 'none', originCountryId: 'in', stateId: 'kl' }),
      expect.anything(),
    ),
  );
  await click('Add question');
  expect(screen.queryByLabelText('Issuing state')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Where this is shown' })).toBeNull();
  type('Question', 'Q');
  await click('Save');
  await waitFor(() =>
    expect(service.saveItem).toHaveBeenCalledWith(
      'faqs',
      null,
      expect.objectContaining({ question: 'Q', serviceId: 's1', countryId: null, stateId: 'kl' }),
    ),
  );
});

const FAQ = {
  id: 'q1',
  question: 'How long?',
  answer: 'A week.\nOr two.',
  answerHtml: null,
  answerDocument: null,
  serviceId: null,
  service: null,
  categoryId: 'c1',
  category: { name: 'Personal' },
  isActive: true,
  archivedAt: null,
  updatedAt: '2026-12-28T10:00:00Z',
};

it('edits a question, also one from before the text editor', async () => {
  service.listItems.mockResolvedValue(page(FAQ));
  open('faqs');
  expect(await screen.findByText('Category: Personal')).toBeTruthy();
  await click('Edit How long?');
  const editor = await screen.findByRole('textbox', { name: 'Answer' });
  expect(editor.textContent).toBe('A week.Or two.');
  await click('Save');
  await waitFor(() => expect(service.saveItem).toHaveBeenCalled());
  const [, , values] = service.saveItem.mock.calls[0];
  expect(values).toMatchObject({ categoryId: 'c1', serviceId: '' });
  expect(values.answerDocument.content).toHaveLength(2);
});

it('copies ticked questions to services, and previews a page', async () => {
  service.listItems.mockResolvedValue(page(FAQ));
  service.copyItems.mockResolvedValue(2);
  service.previewItems.mockResolvedValue([]);
  open('faqs');
  fireEvent.click(await screen.findByRole('checkbox', { name: /How long/ }));
  await click('Copy to…');
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByLabelText('Service category')).toBeTruthy();
  fireEvent.click(dialog.getByLabelText('Apostille'));
  fireEvent.click(dialog.getByLabelText('Attestation'));
  expect(dialog.queryByLabelText('Service category')).toBeNull();
  await click('Copy');
  await waitFor(() =>
    expect(service.copyItems).toHaveBeenCalledWith(
      'faqs',
      ['q1'],
      expect.objectContaining({ serviceIds: ['s1', 's2'], countryId: '' }),
    ),
  );

  await click('Preview');
  expect(await screen.findByText(/customers do not see this section/)).toBeTruthy();
  service.previewItems.mockResolvedValue([FAQ]);
  type('Service', 's1');
  expect(await within(screen.getByRole('dialog')).findByText('How long?')).toBeTruthy();
  expect(service.previewItems).toHaveBeenLastCalledWith(
    'faqs',
    { serviceId: 's1', withDrafts: false },
    expect.anything(),
  );
});

const REVIEW = {
  id: 'r1',
  customerName: 'Asha',
  rating: 4,
  text: 'Quick',
  reviewDate: '2026-05-04',
  image: null,
  applicationId: null,
  sourceName: 'Google',
  permissionNote: 'By email',
  isSourceChecked: false,
  serviceId: 's1',
  service: { name: 'Apostille' },
  country: null,
  status: 'PENDING',
  isActive: false,
  archivedAt: null,
  updatedAt: '2026-12-28T10:00:00Z',
};

it('approves reviews, and says when some of them are not complete', async () => {
  service.listItems.mockResolvedValue(page(REVIEW));
  service.changeItems.mockResolvedValue(0);
  open('reviews');
  expect(await screen.findByText('Google, not checked')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Activate|Duplicate/ })).toBeNull();
  await click('Approve the review by Asha');
  await waitFor(() =>
    expect(service.setItemApproval).toHaveBeenCalledWith('reviews', 'r1', 'APPROVED'),
  );
  fireEvent.click(screen.getByRole('checkbox', { name: /Asha/ }));
  await click('Approve');
  await waitFor(() => expect(service.changeItems).toHaveBeenCalledWith('reviews', ['r1'], 'approve'));
});

it('does not let anyone change what a customer wrote', async () => {
  service.listItems.mockResolvedValue(page({ ...REVIEW, applicationId: 'a1', sourceName: null }));
  open('reviews');
  expect(await screen.findByText('Verified customer')).toBeTruthy();
  await click('Edit the review by Asha');
  const dialog = within(screen.getByRole('dialog'));
  for (const label of ['Review', 'Rating', 'Customer display name', 'Service']) {
    expect(dialog.getByLabelText(label).disabled).toBe(true);
  }
  expect(dialog.queryByLabelText('Source')).toBeNull();
  expect(dialog.getByLabelText(/Position/).disabled).toBe(false);
});

it('adds a pricing rule with charges, and shows why it was refused', async () => {
  service.saveItem.mockRejectedValueOnce(
    Object.assign(new Error('Validation failed'), {
      details: [
        { field: 'body.charges', message: 'Add at least one charge' },
        { field: 'body.charges.0.amount', message: 'Enter an amount' },
      ],
    }),
  );
  service.saveItem.mockResolvedValue({});
  service.listItems.mockResolvedValue(page());
  open('pricing');
  const add = await screen.findByRole('button', { name: 'Add pricing rule' });
  await waitFor(() => expect(add.disabled).toBe(false));
  fireEvent.click(add);
  type('Service', 's1');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Enter an amount')).toBeTruthy();

  type('Amount, charge 1', '1500');
  fireEvent.click(screen.getByRole('button', { name: 'Add charge' }));
  type('Type, charge 2', 'GOVERNMENT');
  type('Charged, charge 2', 'APPLICATION');
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(service.saveItem).toHaveBeenCalledTimes(2));
  expect(service.saveItem.mock.lastCall[2]).toMatchObject({
    serviceId: 's1',
    mode: 'FIXED',
    isPublished: false,
    charges: [
      { type: 'SERVICE', amount: '1500', per: 'DOCUMENT', isTaxable: true },
      { type: 'GOVERNMENT', per: 'APPLICATION' },
    ],
  });
});

it('compares draft rules with what customers see now', async () => {
  const speed = { id: 'p1', name: 'Normal', daysMin: 3, daysMax: 5 };
  const rule = {
    id: 'r1',
    name: 'New price',
    appliesTo: { service: 'Apostille', destination: 'France' },
    mode: 'FIXED',
    currency: 'INR',
    charges: [{ type: 'SERVICE', name: '', amount: '1200.00', per: 'DOCUMENT' }],
    isDraft: true,
    isUsed: true,
  };
  service.simulatePrice.mockResolvedValue({
    live: {
      quote: { isOffered: true, total: null, processingOptions: [{ ...speed, total: null }] },
      problem: 'No pricing rule applies',
      rules: [],
    },
    withDrafts: {
      quote: {
        isOffered: true,
        currency: 'INR',
        total: '1200.00',
        lines: [{ name: 'Service fee', per: 'DOCUMENT', quantity: 1, amount: '1200.00' }],
        discounts: [],
        taxes: [],
        processingOptionId: 'p1',
        processingOptions: [{ ...speed, total: '1200.00', currency: 'INR' }],
      },
      problem: null,
      rules: [rule, { ...rule, id: 'r2', name: 'Old', isUsed: false, reason: 'Only for 5 documents' }],
    },
  });
  open('pricing?tab=simulator');
  await screen.findByRole('option', { name: 'Apostille' });
  fireEvent.change(screen.getByLabelText('Service'), { target: { value: 's1' } });
  fireEvent.change(screen.getByLabelText('Number of documents'), { target: { value: '3' } });
  expect(await screen.findByText('No pricing rule applies.')).toBeTruthy();
  expect(screen.getByText('Not used: Only for 5 documents.')).toBeTruthy();
  expect(screen.getByRole('row', { name: 'Normal 3 to 5 days Custom quote ₹1,200' })).toBeTruthy();
  await waitFor(() =>
    expect(service.simulatePrice.mock.lastCall[0]).toMatchObject({ serviceId: 's1', documentCount: '3' }),
  );
});
