import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newField } from '../../pages/admin/legalization/formBuilder/formModel.js';
import { FormRenderer } from './FormRenderer.jsx';
import { splitPhone } from './formState.js';

const field = (id, type, extra) => ({ ...newField(type), id, label: id, key: id, ...extra });
const option = (id) => ({ id, label: id, dependsOn: [] });
const FORM = {
  countries: [{ id: 'in', name: 'India', isActive: true }, { id: 'fr', name: 'France', isActive: true }],
  states: [{ id: 'kl', name: 'Kerala', countryId: 'in', isActive: true }],
  fixedOptionIds: [],
  values: {},
  steps: [
    {
      id: 's1',
      title: 'You',
      fields: [
        field('Name', 'TEXT', { isRequired: true, defaultValue: 'Asha' }),
        field('Phone', 'PHONE', { isRequired: true, defaultValue: '+971501234567' }),
        field('Translate', 'RADIO', { options: [option('Yes'), option('No')] }),
        field('Language', 'SELECT', {
          isRequired: true,
          options: [option('Hindi')],
          visibleWhen: { match: 'ALL', rules: [{ fieldId: 'Translate', operator: 'EQUALS', value: 'Yes' }] },
        }),
      ],
    },
    { id: 's2', title: 'Fixed', fields: [field('Fee', 'SELECT', { isFixed: true, defaultValue: 'Courier', options: [option('Courier')] })] },
    {
      id: 's3',
      title: 'Documents',
      fields: [
        field('Scan', 'DOCUMENT', { isRequired: true, maxSizeMb: 1 }),
        field('Subjects', 'MULTI_SELECT', { options: [option('Law'), option('Art')] }),
        field('Address', 'ADDRESS'),
        field('I agree', 'CONSENT', { isRequired: false }),
      ],
    },
  ],
};
const button = (name) => screen.getByRole('button', { name });
const input = (name) => screen.getByLabelText(name);
const type = (name, value) => fireEvent.change(input(name), { target: { value } });
const pdf = (size = 10) => new File(['x'.repeat(size)], 'scan.pdf', { type: 'application/pdf' });
const choose = (file) => fireEvent.change(input('Scan'), { target: { files: [file] } });

let onSubmit;
let onUpload;
const open = (props) =>
  render(<FormRenderer form={FORM} {...{ onSubmit, onUpload }} {...props} />);

beforeEach(() => {
  onSubmit = vi.fn().mockResolvedValue();
  onUpload = vi.fn().mockResolvedValue({ id: 'file1', name: 'scan.pdf', size: 10 });
});
afterEach(cleanup);

it('goes through the steps and sends only what counts', async () => {
  open();
  expect(screen.getByText('Step 1 of 2')).toBeTruthy(); // The fixed step is left out.
  expect(screen.queryByLabelText('Language')).toBeNull();

  fireEvent.click(input('Yes'));
  fireEvent.click(button('Next'));
  expect(screen.getByText('This is required')).toBeTruthy();
  await waitFor(() => expect(document.activeElement).toBe(input('Language')));
  type('Language', 'Hindi');
  fireEvent.click(input('No')); // What was chosen in the hidden field no longer counts.
  fireEvent.click(button('Next'));

  await waitFor(() => expect(document.activeElement.textContent).toBe('Documents'));
  choose(pdf());
  expect(button('Send').disabled).toBe(true);
  await screen.findByText('scan.pdf');
  fireEvent.click(button('Choose…'));
  fireEvent.click(input('Law'));
  fireEvent.click(input('Art'));
  type('Country', 'in');
  type('State (optional)', 'kl');
  fireEvent.click(button('Send'));
  expect(screen.getByText('Enter the city')).toBeTruthy();
  type('City', 'Kochi');
  type('Address line 1', 'MG Road');
  fireEvent.click(button('Send'));

  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  expect(onSubmit.mock.calls[0][0]).toEqual({
    Name: 'Asha',
    Phone: '+971501234567',
    Translate: 'No',
    Fee: 'Courier',
    Scan: ['file1'],
    Subjects: ['Law', 'Art'],
    Address: { countryId: 'in', stateId: 'kl', region: '', city: 'Kochi', line1: 'MG Road' },
  });
});

it('shows what the server refuses in the step it is about', async () => {
  onSubmit.mockRejectedValue({
    message: 'Check the values',
    details: [
      { field: 'body.answers.Phone', message: 'Not a phone number' },
      { field: 'body.token', message: 'Expired' },
    ],
  });
  open({ form: { ...FORM, steps: [FORM.steps[0], { ...FORM.steps[2], fields: FORM.steps[2].fields.slice(3) }] } });
  fireEvent.click(button('Next'));
  fireEvent.click(await screen.findByRole('button', { name: 'Send' }));
  expect(await screen.findByText('Not a phone number')).toBeTruthy();
  expect(screen.getByText('Expired')).toBeTruthy();
  expect(screen.getByText('Step 1 of 2')).toBeTruthy();
});

it('tells what is entered, and continues with it', () => {
  const onChange = vi.fn();
  open({ onChange });
  expect(onChange).not.toHaveBeenCalled();
  type('Name', '');
  const [[draft]] = onChange.mock.calls;
  expect(draft).toMatchObject({ stepId: 's1', answers: { Name: '', Phone: '+971501234567' } });
  cleanup();
  open({ draft });
  // It was emptied, so the default value does not come back.
  expect(input('Name').value).toBe('');
  cleanup();
  open({ draft: { answers: { Scan: ['f'] }, stepId: 's3' }, files: { f: { name: 'old.pdf' } } });
  expect(screen.getByText('old.pdf')).toBeTruthy();
  fireEvent.click(button('Previous'));
  expect(input('Name').value).toBe('Asha');
  cleanup();
  // The type of the field was changed in the meantime.
  open({ draft: { answers: { Name: 'Ravi' } }, form: { ...FORM, steps: [{ id: 's1', title: 'You', fields: [field('Name', 'CHECKBOXES', { options: [option('A')] })] }] } });
  expect(input('A').checked).toBe(false);
});

it('goes on only when the step was accepted', async () => {
  const onNext = vi.fn().mockResolvedValueOnce(false).mockRejectedValueOnce({
    message: 'Check',
    details: [{ field: 'body.answers.Name', message: 'Not a name' }],
  });
  open({ onNext });
  const next = async () => fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  await next();
  await next();
  expect(await screen.findByText('Not a name')).toBeTruthy();
  await next();
  expect(await screen.findByText('Step 2 of 2')).toBeTruthy();
  expect(onNext).toHaveBeenCalledTimes(3);
});

it('does not fill in default values again in a saved form', () => {
  open({ form: { ...FORM, values: { Phone: '+919876543210' } } });
  expect(input('Name').value).toBe('');
  expect(input('Phone').value).toBe('9876543210');
});

it('explains why a file was not added', async () => {
  open({ form: { ...FORM, steps: [FORM.steps[2]] } });
  choose(pdf(1024 * 1024 + 1));
  expect(await screen.findByText('“scan.pdf” is larger than 1 MB')).toBeTruthy();
  onUpload.mockRejectedValueOnce(new Error('Choose a file of this type: PDF'));
  choose(pdf());
  expect(await screen.findByText('Choose a file of this type: PDF')).toBeTruthy();
  expect(button('Send').disabled).toBe(false);
});

it('splits phone numbers', () => {
  expect(splitPhone('+971501234567')).toEqual({ country: 'AE', number: '501234567' });
  expect(splitPhone('+1 415 555 0100')).toEqual({ country: 'US', number: '415 555 0100' });
  expect(splitPhone('98765')).toEqual({ country: 'IN', number: '98765' });
});
