import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as service from '../../services/trackingService.js';
import { OwnCases } from './OwnCases.jsx';

vi.mock('../../services/trackingService.js');

const STATUS = { name: 'Documents Awaited', description: 'Please send them.', stage: 'WAITING' };
const ROW = {
  kind: 'application',
  id: 'a1',
  reference: 'GWL-1',
  isQuote: false,
  service: 'Apostille',
  country: 'UAE',
  status: STATUS,
  total: '1000.00',
  currency: 'INR',
  createdAt: '2026-12-28T10:00:00Z',
};
const REQUEST = { id: 'r1', name: 'Passport', note: 'Both sides', status: 'OPEN', problem: null, files: [] };
const ITEM = {
  ...ROW,
  updatedAt: ROW.createdAt,
  customer: 'Asha',
  message: null,
  city: null,
  state: null,
  originCountry: { name: 'India' },
  visaCategory: null,
  processingOption: 'Normal',
  translationOption: null,
  translationPages: 0,
  documentCount: 1,
  deliverTo: 'Road 1',
  quote: null,
  canContinue: false,
  expiresAt: null,
  canWrite: true,
  requests: [REQUEST],
  files: [],
  events: [
    { id: 'e2', type: 'MESSAGE', isByYou: false, status: null, note: 'Hello', createdAt: ROW.createdAt },
    { id: 'e1', type: 'CREATED', isByYou: true, status: 'Application Submitted', note: null, createdAt: ROW.createdAt },
  ],
  uploadRules: { fileTypes: ['PDF', 'JPG'], maxSizeMb: 1 },
};

let router;
function open(search = '') {
  router = createMemoryRouter([{ path: '/track', element: <OwnCases /> }], {
    initialEntries: [`/track${search}`],
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
const type = async (label, value) =>
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
const click = async (name) => fireEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  service.listOwn.mockResolvedValue({ emails: ['a@b.c'], items: [ROW] });
  service.openOwn.mockResolvedValue(ITEM);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('asks for a code before it shows anything', async () => {
  service.listOwn.mockResolvedValue({ emails: [], items: [] });
  service.startTracking.mockRejectedValueOnce(new Error('The code is not right'));
  open('?application=a1');
  await type('Your email address', 'a@b.c');
  await click('Send me a code');
  await type('Code from the email', '000000');
  await click('Show my applications');
  expect((await screen.findByRole('alert')).textContent).toBe('The code is not right');
  expect(service.openOwn).not.toHaveBeenCalled();

  service.listOwn.mockResolvedValue({ emails: ['a@b.c'], items: [ROW] });
  await type('Code from the email', '123456');
  await click('Show my applications');
  // The link in the email named this application.
  expect(await screen.findByRole('heading', { name: 'GWL-1' })).toBeTruthy();
  expect(service.startTracking).toHaveBeenLastCalledWith(
    expect.objectContaining({ email: 'a@b.c', code: '123456' }),
  );
});

it('opens an application from the list and shows its timeline', async () => {
  open();
  fireEvent.click(await screen.findByRole('link', { name: 'GWL-1' }));
  expect(await screen.findByText('Message from Globalwayz')).toBeTruthy();
  expect(screen.getByText('Please send them.')).toBeTruthy();
  expect(service.openOwn).toHaveBeenCalledWith('application', 'a1', expect.anything());
  await click('Back to the list');
  expect(await screen.findByRole('heading', { name: 'Applications' })).toBeTruthy();
});

it('uploads a document that was asked for', async () => {
  service.uploadDocument.mockResolvedValue({
    ...ITEM,
    requests: [{ ...REQUEST, status: 'SENT', files: [{ id: 'f', name: 'pass.pdf' }] }],
  });
  open('?application=a1');
  const input = await screen.findByLabelText('File for Passport');
  const big = new File([new Uint8Array(1024 * 1024 + 1)], 'big.pdf');
  fireEvent.change(input, { target: { files: [big] } });
  expect((await screen.findByRole('alert')).textContent).toContain('larger than 1 MB');
  expect(service.uploadDocument).not.toHaveBeenCalled();

  const file = new File(['x'], 'pass.pdf');
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByText('We are checking it')).toBeTruthy();
  expect(screen.getByText('pass.pdf')).toBeTruthy();
  expect(service.uploadDocument).toHaveBeenCalledWith('a1', 'r1', file);
});

it('sends a message', async () => {
  service.writeMessage.mockResolvedValue(ITEM);
  open('?application=a1');
  await type('Your message', 'When is it ready?');
  await click('Send message');
  await waitFor(() =>
    expect(service.writeMessage).toHaveBeenCalledWith('application', 'a1', 'When is it ready?'),
  );
  expect(await screen.findByText('We received your message.')).toBeTruthy();
});
