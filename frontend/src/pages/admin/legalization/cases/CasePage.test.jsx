import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as service from '../../../../services/casesService.js';
import * as legalizationService from '../../../../services/legalizationService.js';
import { AuditTrail } from './AuditTrail.jsx';
import { CaseList } from './CaseList.jsx';
import { CasePage } from './CasePage.jsx';

vi.mock('../../../../services/casesService.js');
vi.mock('../../../../services/legalizationService.js');

const status = (id, name, stage) => ({
  id,
  name,
  stage,
  isActive: true,
  isForEnquiries: true,
  isForApplications: true,
});
const NEW = status('st1', 'Application Submitted', 'NEW');
const HOLD = status('st2', 'On Hold', 'WAITING');
const ITEM = {
  id: 'a1',
  reference: 'GWL-1',
  customerName: 'Asha',
  email: 'asha@example.com',
  phone: '1',
  service: { id: 's1', name: 'Apostille' },
  status: NEW,
  assignedTo: null,
  documentCount: 2,
  quote: null,
  total: null,
  currency: null,
  answers: [],
  files: [],
  requests: [],
  formVersion: null,
  hasCustomerNews: true,
  archivedAt: null,
  createdAt: '2026-12-28T10:00:00Z',
  updatedAt: '2026-12-28T10:00:00Z',
  events: [
    {
      id: 'e1',
      type: 'EDITED',
      actor: 'STAFF',
      note: null,
      details: { changes: [{ label: 'Phone', from: '2', to: '1' }] },
      createdAt: '2026-12-28T10:00:00Z',
      createdBy: { email: 'staff@example.com' },
      isShared: false,
    },
  ],
};

function open(element, path = '/admin/legalization/applications/a1') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}
const click = async (name) => fireEvent.click(await screen.findByRole('button', { name }));
const panel = async (name) =>
  within((await screen.findByRole('heading', { name })).closest('section'));

beforeEach(() => {
  service.getCase.mockResolvedValue(ITEM);
  service.listCases.mockResolvedValue({ items: [ITEM], total: 1, page: 1, pageCount: 1 });
  legalizationService.getEmailStatus.mockResolvedValue(true);
  legalizationService.getReferences.mockResolvedValue({
    statuses: [NEW, HOLD],
    staff: [{ id: 'u1', name: 'staff@example.com', isActive: true }],
    services: [],
    countries: [],
    states: [],
    cities: [],
    categories: [],
    options: [],
    optionLists: [],
    visaCategories: [],
    processingOptions: [],
    translationOptions: [],
    languages: [],
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('changes the status with a note, assigns staff and shows the history', async () => {
  open(<CasePage kind="application" id="a1" />);
  const statuses = await panel('Status');
  fireEvent.change(statuses.getByLabelText('Status'), { target: { value: 'st2' } });
  fireEvent.change(statuses.getByLabelText(/Note for the customer/), {
    target: { value: 'Holiday' },
  });
  await click('Update status');
  await waitFor(() =>
    expect(service.changeCaseStatus).toHaveBeenCalledWith('application', 'a1', {
      statusId: 'st2',
      note: 'Holiday',
    }),
  );

  fireEvent.change(screen.getByLabelText('Who works on this'), { target: { value: 'u1' } });
  await waitFor(() =>
    expect(service.assignCase).toHaveBeenCalledWith('application', 'a1', 'u1'),
  );

  const history = await panel('History');
  expect(history.getByText('Details changed')).toBeTruthy();
  expect(history.getByText(/staff@example.com/)).toBeTruthy();
});

it('keeps notes and messages apart', async () => {
  open(<CasePage kind="application" id="a1" />);
  await click('Internal note');
  fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'Call back' } });
  await click('Save note');
  await waitFor(() =>
    expect(service.addNote).toHaveBeenCalledWith('application', 'a1', 'Call back'),
  );
  expect(service.sendMessage).not.toHaveBeenCalled();
});

it('does not let staff assign work or export the list', async () => {
  open(<CasePage kind="application" id="a1" />, '/staff/applications/a1');
  await panel('Status');
  expect(screen.queryByLabelText('Who works on this')).toBeNull();
  cleanup();

  open(<CaseList kind="application" title="Applications" />, '/staff');
  const link = await screen.findByRole('link', { name: 'GWL-1' });
  expect(link.getAttribute('href')).toBe('/staff/applications/a1');
  expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull();
});

it('filters the list, and exports what the filters match', async () => {
  // jsdom cannot make links to files.
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  service.exportCases.mockResolvedValue(new Blob(['x']));
  open(<CaseList kind="application" title="Applications" />, '/admin/legalization/applications');
  await screen.findByRole('link', { name: 'GWL-1' });
  await screen.findByRole('option', { name: 'On Hold' });
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'st2' } });
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
  await waitFor(() =>
    expect(service.listCases).toHaveBeenLastCalledWith(
      'application',
      expect.objectContaining({ status: 'st2', from: '2026-12-01' }),
      expect.anything(),
    ),
  );
  await click('Export CSV');
  await waitFor(() =>
    expect(service.exportCases).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({ status: 'st2', from: '2026-12-01', page: undefined }),
    ),
  );
});

it('lists what everyone did', async () => {
  const about = { kind: 'application', id: 'a1', reference: 'GWL-1', customer: 'Asha' };
  const items = [{ ...ITEM.events[0], case: about }];
  service.listAudit.mockResolvedValue({ items, total: 1, page: 1, pageCount: 1 });
  open(<AuditTrail />);
  expect(await screen.findByText('Details changed', { selector: 'div' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'GWL-1' }).getAttribute('href')).toBe(
    '/admin/legalization/applications/a1',
  );
});
