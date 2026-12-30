import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startingChoices } from '../../../components/legalization/priceDefaults.js';
import * as forms from '../../../services/formsService.js';
import * as api from '../../../services/legalizationService.js';
import { newField, newStep } from '../../admin/legalization/formBuilder/formModel.js';
import ApplyPage from './ApplyPage.jsx';

vi.mock('../../../services/formsService.js');
vi.mock('../../../services/legalizationService.js');

const step = (id, title, fields) => ({ ...newStep(), id, title, fields });
const formOf = (versionId, steps) => ({
  versionId,
  countries: [],
  states: [],
  fixedOptionIds: [],
  values: {},
  steps,
});
const NAME = { ...newField('TEXT'), id: 'name', label: 'Full name' };
const EXTRA = { ...newField('TEXT'), id: 'extra', label: 'Nickname', isRequired: true };
const YOU = step('s', 'You', [NAME]);
const SPEED = { id: 'n', name: 'Normal', daysMin: 5, daysMax: 7, currency: 'INR' };
const priced = (total) => ({
  isOffered: true,
  total,
  subtotal: total,
  currency: 'INR',
  lines: [],
  discounts: [],
  taxes: [],
  processingOptionId: 'n',
  processingOptions: [SPEED],
});
const SERVICE = {
  id: 's1',
  slug: 'degree',
  name: 'Degree',
  countries: [],
  originCountries: [],
  states: [],
  cities: [],
};
const QUOTE = {
  reference: 'GWQ-1',
  expiresAt: '2027-01-29T00:00:00.000Z',
  service: { name: 'Degree', slug: 'degree' },
  customer: { name: 'Asha' },
  choices: { documentCount: 1 },
  order: {
    service: 'degree',
    choices: { ...startingChoices(), processingOptionId: 'n', translationPages: '0' },
    answers: {},
  },
  quote: priced('800.00'),
  fields: [],
  files: [],
  draft: null,
  form: formOf('v1', [YOU]),
};
const JOURNEY = formOf('v1', [
  YOU,
  step('o', 'Apostille details', [{ ...newField('ORDER'), id: 'order' }]),
  step('r', 'Review and submit', [
    { ...newField('REVIEW'), id: 'review' },
    { ...newField('CONSENT'), id: 'terms', label: 'I accept the terms' },
  ]),
]);
const refusal = (code, extra) => Object.assign(new Error('Refused'), { code, status: 409, ...extra });
const press = async (name) => {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button.disabled).toBe(false));
  fireEvent.click(button);
};
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const open = (quote) => {
  api.openQuote.mockResolvedValue({ ...QUOTE, ...quote });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/apply#secret']}>
        <ApplyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  vi.resetAllMocks();
  forms.saveFormDraft.mockResolvedValue({ savedAt: 'now', quote: QUOTE.quote });
  api.getLegalizationOverview.mockResolvedValue({ services: [SERVICE] });
  api.getLegalizationService.mockResolvedValue(SERVICE);
  api.getLegalizationEstimate.mockResolvedValue({ quote: QUOTE.quote, fields: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('keeps the answers when the form was changed in the meantime', async () => {
  open();
  await screen.findByLabelText('Full name (optional)');
  type('Full name (optional)', 'Ravi');
  forms.submitForm.mockRejectedValueOnce(refusal('FORM_CHANGED'));
  api.openQuote.mockResolvedValue({
    ...QUOTE,
    form: formOf('v2', [step('s', 'You', [NAME, EXTRA])]),
    draft: { stepId: 's', answers: { name: 'Ravi' }, order: null },
  });
  await press('Send application');
  expect(await screen.findByText(/This form was changed while/)).toBeTruthy();
  expect(screen.getByLabelText('Full name (optional)').value).toBe('Ravi');

  type('Nickname', 'R');
  forms.submitForm.mockResolvedValue({ reference: 'GWL-000001', isEmailed: true });
  await press('Send application');
  expect(await screen.findByText('GWL-000001')).toBeTruthy();
  expect(screen.getByText(/confirmation by email/)).toBeTruthy();
  expect(forms.submitForm).toHaveBeenLastCalledWith({
    token: 'secret',
    formVersionId: 'v2',
    answers: { name: 'Ravi', extra: 'R' },
    total: '800.00',
  });
});

it('saves a draft on the server a moment after typing, and nothing in the browser', async () => {
  open();
  await screen.findByLabelText('Full name (optional)');
  vi.useFakeTimers();
  type('Full name (optional)', 'R');
  type('Full name (optional)', 'Ravi');
  expect(forms.saveFormDraft).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(5000);
  expect(forms.saveFormDraft).toHaveBeenCalledTimes(1);
  expect(forms.saveFormDraft.mock.calls[0][0]).toMatchObject({
    token: 'secret',
    formVersionId: 'v1',
    answers: { name: 'Ravi' },
    stepId: 's',
  });
  expect(sessionStorage.length + localStorage.length).toBe(0);
});

it('goes from the applicant to the overview, with a new price for other choices', async () => {
  open({ form: JOURNEY });
  await screen.findByLabelText('Full name (optional)');
  type('Full name (optional)', 'Ravi');
  await press('Next');
  await screen.findByLabelText('Speed');
  expect(forms.saveFormDraft.mock.lastCall[0]).toMatchObject({ checkStepId: 's' });

  type('Number of documents', '');
  await press('Next');
  expect(await screen.findByText('This is required')).toBeTruthy();
  type('Number of documents', '3');
  const changed = { ...QUOTE, form: JOURNEY, quote: priced('2400.00'), choices: { documentCount: 3 } };
  changed.order = { ...QUOTE.order, choices: { ...QUOTE.order.choices, documentCount: '3' } };
  changed.draft = { stepId: 'o', answers: { name: 'Ravi' }, order: null };
  forms.changeQuoteChoices.mockResolvedValue(changed);
  await press('Next');
  expect(await screen.findByText('Step 3 of 3')).toBeTruthy();
  expect(forms.changeQuoteChoices.mock.calls[0][0]).toMatchObject({
    token: 'secret',
    order: { service: 'degree', choices: { documentCount: '3', processingOptionId: 'n' } },
  });
  expect(screen.getByText('Ravi')).toBeTruthy();
  expect(screen.getAllByText('₹2,400')).toHaveLength(1);

  // The same choices are not sent again.
  await press('Edit Apostille details');
  await press('Next');
  await screen.findByText('Step 3 of 3');
  expect(forms.changeQuoteChoices).toHaveBeenCalledTimes(1);

  await press('Send application');
  expect(screen.getByText('Tick this to continue')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('I accept the terms'));
  forms.submitForm.mockRejectedValueOnce(refusal('PRICE_CHANGED'));
  forms.saveFormDraft.mockResolvedValue({ quote: priced('2500.00') });
  await press('Send application');
  expect(await screen.findByText('₹2,500')).toBeTruthy();
  forms.submitForm.mockResolvedValue({ reference: 'GWL-000002', isEmailed: false });
  await press('Send application');
  expect(await screen.findByText('GWL-000002')).toBeTruthy();
  expect(forms.submitForm.mock.lastCall[0].total).toBe('2500.00');
});

it('does not ask for the same options twice', async () => {
  const options = [{ id: 'courier', label: 'Courier', dependsOn: [] }];
  const delivery = { ...newField('SELECT'), id: 'd', label: 'Delivery', options };
  const asked = { type: 'SELECT', isRequired: false };
  api.getLegalizationEstimate.mockResolvedValue({
    quote: QUOTE.quote,
    fields: [
      { ...asked, id: 'q1', label: 'How to send it', options },
      { ...asked, id: 'q2', label: 'Purpose', options: [{ id: 'job', label: 'Job', dependsOn: [] }] },
    ],
  });
  const [you, order] = JOURNEY.steps;
  open({ form: formOf('v1', [order, { ...you, fields: [delivery] }]) });
  expect(await screen.findByLabelText('Purpose (optional)')).toBeTruthy();
  expect(screen.queryByLabelText('How to send it (optional)')).toBeNull();
});

it('shows only the reference once the application was sent', async () => {
  api.openQuote.mockResolvedValue({});
  open({ applicationReference: 'GWL-000003' });
  expect(await screen.findByText('GWL-000003')).toBeTruthy();
  expect(screen.queryByText('Degree')).toBeNull();
});
