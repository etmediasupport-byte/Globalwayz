import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ApplyPage from '../../pages/public/legalization/ApplyPage.jsx';
import * as api from '../../services/legalizationService.js';
import { ApiError } from '../../utils/ApiError.js';
import { QuoteCalculator } from './QuoteCalculator.jsx';

vi.mock('../../services/legalizationService.js');

const TOKEN = 'x'.repeat(43);
const SERVICE = {
  id: 's1',
  slug: 'degree',
  name: 'Degree',
  countries: [{ id: 'u', name: 'UAE' }],
  originCountries: [{ id: 'i', name: 'India' }],
  states: [{ id: 'k', name: 'Kerala', countryId: 'i' }],
  cities: [],
  visaCategories: [],
  translationOptions: [{ id: 'tr', name: 'Hindi to English' }],
};
const SPEEDS = [
  { id: 'n', name: 'Normal', daysMin: 5, daysMax: 7, total: '1000.00', currency: 'INR' },
  { id: 'e', name: 'Express', daysMin: 2, daysMax: 2, total: '1550.50', currency: 'INR' },
];
const CUSTOM = { isOffered: true, processingOptionId: 'n', processingOptions: SPEEDS, total: null };
const PRICED = {
  ...CUSTOM,
  processingOptionId: 'e',
  currency: 'INR',
  lines: [
    { name: 'Service fee', per: 'DOCUMENT', quantity: 2, amount: '1500.00' },
    { name: 'Courier', per: 'APPLICATION', quantity: 1, amount: '0.00' },
  ],
  subtotal: '1500.00',
  discounts: [{ name: 'Welcome', amount: '100.00' }],
  taxes: [{ name: 'GST', rate: '18', amount: '150.50' }],
  total: '1550.50',
};
const SAVED = {
  quote: PRICED,
  reference: 'GWQ-ABCD-2345',
  token: TOKEN,
  expiresAt: '2027-01-29T00:00:00.000Z',
};
const FIELD = { id: 'f', type: 'TEXT', label: 'University', isRequired: true, options: [] };

function show(element, path = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element },
      { path: '/apply', element: <ApplyPage /> },
      { path: '*', element: null },
    ],
    { initialEntries: [path] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const calculate = () => fireEvent.click(screen.getByRole('button', { name: 'Calculate Cost' }));
const fillIn = () => {
  type('Full name', 'Asha');
  type('Email', 'asha@example.com');
  type('Phone number', '98765 43210');
};
const PLACES = { countryId: 'u', originCountryId: 'i', stateId: 'k' };

beforeEach(() => {
  vi.resetAllMocks();
  api.getLegalizationOverview.mockResolvedValue({
    services: [SERVICE, { slug: 'birth', name: 'Birth' }],
  });
  api.getLegalizationEstimate.mockResolvedValue({ quote: CUSTOM, fields: [] });
});
afterEach(cleanup);

it('starts with the service and places of the page, and sends what was entered', async () => {
  api.getLegalizationEstimate.mockResolvedValue({ quote: CUSTOM, fields: [FIELD] });
  api.createQuote.mockResolvedValue(SAVED);
  show(<QuoteCalculator service={SERVICE} initial={PLACES} />);
  expect(await screen.findByRole('option', { name: 'Express, 2 days' })).toBeTruthy();
  expect(await screen.findByRole('option', { name: 'Birth' })).toBeTruthy();
  expect(screen.getByLabelText('Service').value).toBe('degree');
  expect(screen.getByLabelText('Country where you will use it').value).toBe('u');
  expect(screen.getByLabelText('State that issued it').value).toBe('k');

  fillIn();
  type('Country code', 'AE');
  type('Number of documents', '2');
  type('Speed', 'e');
  type('University', 'Kerala University');
  calculate();
  expect(await screen.findByText('₹1,550.50')).toBeTruthy();
  expect(screen.getByText('Service fee for 2 documents')).toBeTruthy();
  expect(screen.getByText('−₹100')).toBeTruthy();
  expect(screen.getByText('GST (18%)')).toBeTruthy();
  expect(screen.queryByText('Courier')).toBeNull();
  expect(screen.getByText('GWQ-ABCD-2345')).toBeTruthy();
  expect(screen.getByText(/^2 days/)).toBeTruthy();
  expect(api.createQuote.mock.lastCall[0]).toMatchObject({
    ...PLACES,
    service: 'degree',
    phone: '+971 98765 43210',
    documentCount: '2',
    processingOptionId: 'e',
    answers: { f: 'Kerala University' },
    website: '',
  });
  // The link says nothing about the customer, and its secret is not part of any request address.
  expect(screen.getByRole('link', { name: 'Continue Application' }).getAttribute('href')).toBe(
    `/apply#${TOKEN}`,
  );

  // Changing something keeps the rest and replaces the same quote.
  fireEvent.click(screen.getByRole('button', { name: 'Change details' }));
  expect(screen.getByLabelText('Full name').value).toBe('Asha');
  calculate();
  await waitFor(() => expect(api.createQuote).toHaveBeenCalledTimes(2));
  expect(api.createQuote.mock.lastCall[0].token).toBe(TOKEN);
});

it('explains what is missing, and shows what the server refuses beside the field', async () => {
  show(<QuoteCalculator service={SERVICE} />);
  await screen.findByRole('option', { name: 'Normal, 5 to 7 days' });
  calculate();
  expect(await screen.findAllByText('This is required')).toHaveLength(3);
  expect(screen.getByText('Choose where you will use the document')).toBeTruthy();
  expect(screen.getByText('Choose the state that issued the document')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText('Full name'));
  expect(api.createQuote).not.toHaveBeenCalled();

  // Typing removes the message and does not move to another field.
  screen.getByLabelText('Email').focus();
  type('Email', 'x');
  expect(document.activeElement).toBe(screen.getByLabelText('Email'));
  fillIn();
  type('Country where you will use it', 'u');
  type('State that issued it', 'k');
  api.createQuote.mockRejectedValueOnce(
    new ApiError({
      message: 'Validation failed',
      details: [{ field: 'body.phone', message: 'Enter a valid phone number' }],
    }),
  );
  calculate();
  expect(await screen.findByText('Enter a valid phone number')).toBeTruthy();
  expect(screen.getByLabelText('Phone number').getAttribute('aria-invalid')).toBe('true');

  api.createQuote.mockRejectedValueOnce(new ApiError({ message: 'Unable to reach the server' }));
  calculate();
  expect((await screen.findByRole('alert')).textContent).toBe('Unable to reach the server');
  expect(screen.getByRole('button', { name: 'Calculate Cost' }).disabled).toBe(false);
});

it('handles custom prices and choices that are not offered', async () => {
  api.createQuote.mockResolvedValue({ ...SAVED, quote: CUSTOM });
  show(<QuoteCalculator service={SERVICE} initial={PLACES} />);
  await screen.findByLabelText('Speed');
  fillIn();
  calculate();
  expect(await screen.findByText('We will send you a price')).toBeTruthy();
  expect(screen.getByText(/^5 to 7 days/)).toBeTruthy();
  expect(screen.queryByText(/₹/)).toBeNull();
  expect(screen.getByRole('link', { name: 'Continue Application' })).toBeTruthy();
  cleanup();

  api.getLegalizationEstimate.mockResolvedValue({
    quote: { isOffered: false, processingOptions: [], total: null },
    fields: [],
  });
  show(<QuoteCalculator service={SERVICE} initial={PLACES} />);
  expect(await screen.findByText(/not available for these choices/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Calculate Cost' }).disabled).toBe(true);
});

it('keeps the details when another service is chosen, but not places it does not offer', async () => {
  api.getLegalizationService.mockRejectedValueOnce(new ApiError({ message: 'No' }));
  api.getLegalizationService.mockResolvedValue({ ...SERVICE, slug: 'birth', states: [] });
  show(<QuoteCalculator service={SERVICE} initial={PLACES} />);
  await screen.findByRole('option', { name: 'Birth' });
  fillIn();
  type('Service', 'birth');
  expect(await screen.findByText('The choices could not be loaded.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() =>
    expect(api.getLegalizationEstimate.mock.lastCall.slice(0, 2)).toMatchObject([
      'birth',
      { countryId: 'u', stateId: '' },
    ]),
  );
  expect(screen.getByLabelText('Full name').value).toBe('Asha');
});

it('calculates in the preview without saving', async () => {
  api.getAdminEstimate.mockResolvedValue({ quote: PRICED, fields: [] });
  show(<QuoteCalculator service={SERVICE} initial={PLACES} isPreview />);
  await screen.findByLabelText('Speed');
  fillIn();
  calculate();
  expect(await screen.findByText(/nothing was saved/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Continue Application' })).toBeNull();
  expect(api.createQuote).not.toHaveBeenCalled();
});

const OPENED = {
  reference: 'GWQ-ABCD-2345',
  customer: { name: 'Asha', email: 'asha@example.com', phone: '+919876543210' },
  service: { name: 'Degree', slug: 'degree' },
  choices: { destination: 'UAE', issuedIn: 'Kerala, India', documentCount: 2, translationPages: 0 },
  quote: PRICED,
  answers: { f: 'Kerala University' },
  fields: [FIELD, { ...FIELD, id: 'p', type: 'FILE', label: 'Passport copy' }],
  countries: SERVICE.countries,
  states: SERVICE.states,
};

it('fills in the application form from the quote', async () => {
  api.openQuote.mockResolvedValue(OPENED);
  api.applyForQuote.mockResolvedValue('GWL-000042');
  show(null, `/apply#${TOKEN}`);
  expect((await screen.findByLabelText('Full name')).value).toBe('Asha');
  expect(api.openQuote.mock.lastCall[0]).toBe(TOKEN);
  expect(screen.getByLabelText('Phone number').value).toBe('+919876543210');
  expect(screen.getByLabelText('University').value).toBe('Kerala University');
  expect(screen.getByText('Kerala, India')).toBeTruthy();
  expect(screen.getByText('₹1,550.50')).toBeTruthy();
  expect(screen.getByText('Passport copy')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Send application' }));
  expect(await screen.findByText('GWL-000042')).toBeTruthy();
  expect(api.applyForQuote.mock.lastCall[0]).toMatchObject({
    token: TOKEN,
    customerName: 'Asha',
    answers: { f: 'Kerala University' },
  });
});

it('explains a quote that was used, has expired or could not be loaded', async () => {
  api.openQuote.mockRejectedValueOnce(new ApiError({ message: 'x', code: 'QUOTE_NOT_FOUND' }));
  show(null, `/apply#${TOKEN}`);
  expect(await screen.findByText('This quote is not available')).toBeTruthy();
  cleanup();

  api.openQuote.mockRejectedValueOnce(new ApiError({ message: 'Unable to reach the server' }));
  show(null, `/apply#${TOKEN}`);
  api.openQuote.mockResolvedValue({ reference: 'GWQ-ABCD-2345', applicationReference: 'GWL-000042' });
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('GWL-000042')).toBeTruthy();
});
