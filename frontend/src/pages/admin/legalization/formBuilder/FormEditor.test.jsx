import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as service from '../../../../services/formsService.js';
import { getReferences } from '../../../../services/legalizationService.js';
import { FormEditor } from './FormEditor.jsx';
import { newField, newStep } from './formModel.js';

vi.mock('../../../../services/formsService.js');
vi.mock('../../../../services/legalizationService.js');

const field = (id, type, extra) => ({ ...newField(type), id, label: id, key: id.toLowerCase(), ...extra });
const FORM = {
  id: 'f1',
  name: 'Degree form',
  description: null,
  version: 3,
  publishedNumber: null,
  hasUnpublishedChanges: false,
  archivedAt: null,
  updatedAt: '2026-12-29T10:00:00Z',
  assignments: [],
  steps: [
    { ...newStep(), id: 's1', title: 'You', description: '', visibleWhen: null, fields: [field('Needs', 'RADIO', { optionListId: 'l1' })] },
    { ...newStep(), id: 's2', title: 'Papers', description: '', visibleWhen: null, fields: [field('Language', 'TEXT')] },
  ],
};
const button = (name) => screen.findByRole('button', { name });
const type = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const saved = () => service.saveForm.mock.lastCall[1];

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  service.getForm.mockResolvedValue(FORM);
  service.saveForm.mockImplementation(async (id, { version, steps, isPublishing }) => ({
    ...FORM,
    steps,
    version: version + 1,
    publishedNumber: isPublishing ? 1 : null,
  }));
  getReferences.mockResolvedValue({
    services: [{ id: 'v1', name: 'Degree' }],
    countries: [{ id: 'k1', name: 'France' }],
    states: [],
    cities: [],
    optionLists: [{ id: 'l1', name: 'Yes or no' }],
    options: [{ id: 'yes', label: 'Yes', isActive: true, optionListId: 'l1' }],
  });
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <FormEditor id="f1" />
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('adds a field with a key of its own and publishes', async () => {
  fireEvent.click(await button('Add a field'));
  fireEvent.click(await button(/^Date/));
  type('Label', 'Date of issue');
  fireEvent.blur(screen.getByLabelText('Label'));
  type('Latest', 'TODAY');
  fireEvent.click(await button('Half'));
  fireEvent.click(await button('Publish'));
  await waitFor(() => expect(service.saveForm).toHaveBeenCalledTimes(1));
  expect(saved()).toMatchObject({ version: 3, isPublishing: true });
  expect(saved().steps[0].fields[1]).toMatchObject({
    type: 'DATE',
    label: 'Date of issue',
    key: 'date_of_issue',
    max: 'TODAY',
    width: 'HALF',
  });
  expect(await screen.findByText('Published, version 1')).toBeTruthy();
});

it('shows a field only when an option was chosen', async () => {
  fireEvent.click(await button(/^Papers/));
  fireEvent.click(await button(/^Language/));
  fireEvent.click(screen.getByLabelText(/Show this field only/));
  type('Field', 'Needs');
  type('Value', 'yes');
  fireEvent.click(await button('Save draft'));
  await waitFor(() => expect(service.saveForm).toHaveBeenCalled());
  expect(saved().steps[1].fields[0].visibleWhen).toEqual({
    match: 'ALL',
    rules: [{ fieldId: 'Needs', operator: 'EQUALS', value: 'yes' }],
  });
});

it('saves the draft and marks what is missing when it cannot be published', async () => {
  service.saveForm.mockRejectedValueOnce(
    Object.assign(new Error('Complete the form'), {
      code: 'FORM_INCOMPLETE',
      status: 422,
      details: [{ field: 'Language', message: 'Write a label' }],
    }),
  );
  fireEvent.click(await button('Publish'));
  expect(await screen.findByText(/One thing is left to complete/)).toBeTruthy();
  expect(saved().isPublishing).toBe(false);
  expect(screen.getByText('Draft')).toBeTruthy();
  fireEvent.click(await button(/^Papers/));
  fireEvent.click(await button(/^Language/));
  expect(screen.getByText('Write a label')).toBeTruthy();
  type('Label', 'Languages');
  expect(screen.queryByText('Write a label')).toBeNull();
});

it('orders steps with the arrow keys, and copies and deletes them', async () => {
  fireEvent.keyDown(await button('Drag You'), { key: 'ArrowDown' });
  fireEvent.click(await button('Duplicate You'));
  const names = () =>
    within(screen.getByRole('list', { name: 'Steps' }))
      .getAllByRole('button', { name: /^Drag (You|Papers)/ })
      .map((item) => item.getAttribute('aria-label'));
  expect(names()).toEqual(['Drag Papers', 'Drag You', 'Drag You']);
  fireEvent.click(await button('Delete You'));
  expect(names()).toEqual(['Drag Papers', 'Drag You']);
});

it('has each part of the application once, and steps that can be turned off', async () => {
  fireEvent.click(await button(/^Papers/));
  fireEvent.click(await button('Add a field'));
  fireEvent.click(await button(/^Overview/));
  fireEvent.click(await button('Add a field'));
  expect(screen.queryByRole('button', { name: /^Overview/ })).toBeNull();
  fireEvent.click(await button(/^Service and choices/));
  fireEvent.click(screen.getByLabelText('Reason for travel'));
  type('Speed (optional)', 'How fast');
  fireEvent.click(await button(/^You/));
  fireEvent.click(screen.getByLabelText('Use this step'));
  fireEvent.click(screen.getByLabelText('Degree'));
  fireEvent.click(await button('Save draft'));
  await waitFor(() => expect(service.saveForm).toHaveBeenCalled());
  const [you, papers] = saved().steps;
  expect(you).toMatchObject({ isEnabled: false, serviceIds: ['v1'] });
  expect(papers.fields.find(({ type: kind }) => kind === 'ORDER')).toMatchObject({
    hiddenParts: ['visaCategoryId'],
    partLabels: { processingOptionId: 'How fast' },
  });
  expect(screen.getByText(/turned off/)).toBeTruthy();
});

it('asks which version to keep when someone else saved', async () => {
  service.saveForm.mockRejectedValueOnce(Object.assign(new Error('Changed'), { code: 'CONFLICT', status: 409 }));
  fireEvent.click(await button('Save draft'));
  service.getForm.mockResolvedValue({ ...FORM, version: 9 });
  fireEvent.click(await button('Keep mine'));
  await waitFor(() => expect(saved()).toMatchObject({ version: 9, isPublishing: false }));
});
