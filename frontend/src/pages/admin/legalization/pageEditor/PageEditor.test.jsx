import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as service from '../../../../services/cmsService.js';
import PageEditor from './PageEditor.jsx';
import { newSection } from './sectionList.js';

vi.mock('../../../../services/cmsService.js');
vi.mock('../../../../services/legalizationService.js');

const doc = (text) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});
const pageOf = (text) => ({
  type: 'page',
  sections: [
    { ...newSection('rich-text'), id: 'text', title: 'Our text', text: { document: doc(text) } },
    { ...newSection('faqs'), id: 'faqs' },
    { ...newSection('hero'), id: 'hero' },
  ],
});
const STANDARD = { type: 'page', sections: [{ ...newSection('hero'), id: 'standard' }] };
const PAGE = {
  id: 'p1',
  version: 3,
  isPublished: true,
  hasUnpublishedChanges: false,
  updatedAt: '2026-12-29T10:00:00Z',
  document: pageOf('Hello Kerala'),
};
const INHERITED = { id: 'p0', title: 'Degree', target: { kind: 'SERVICE', serviceId: 's1' } };
const INFO = { title: 'Degree for France', path: '/legalization/degree/france', isReachable: true };

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  // jsdom does not measure text.
  Range.prototype.getClientRects = () => [];
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  document.elementFromPoint = () => null;
  service.getPage.mockResolvedValue({ ...INFO, page: PAGE, standard: STANDARD, inherited: null });
  service.savePage.mockImplementation(async ({ version, event }) => ({
    ...PAGE,
    version: version + 1,
    isPublished: event === 'PUBLISHED',
  }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function open(address = '/editor?kind=SERVICE&serviceId=s1&countryId=k1') {
  const router = createMemoryRouter([{ path: '/editor', element: <PageEditor /> }], {
    initialEntries: [address],
  });
  // Strict mode, as in development: the editor is created twice there.
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
const button = (name) => screen.findByRole('button', { name });

it('opens the draft of the page in the address, and publishes it', async () => {
  open();
  expect(await screen.findByText('Hello Kerala')).toBeTruthy();
  expect(service.getPage.mock.calls[0][0]).toEqual({
    kind: 'SERVICE',
    serviceId: 's1',
    countryId: 'k1',
  });
  fireEvent.click(await button('Publish'));
  await waitFor(() => expect(service.savePage).toHaveBeenCalledTimes(1));
  const [saved] = service.savePage.mock.calls[0];
  expect(saved).toMatchObject({ version: 3, event: 'PUBLISHED' });
  expect(JSON.stringify(saved.document)).toContain('Hello Kerala');
});

const lastSections = () => service.savePage.mock.lastCall[0].document.sections;
const save = async () => {
  service.savePage.mockClear();
  fireEvent.click(await button('Save draft'));
  await waitFor(() => expect(service.savePage).toHaveBeenCalled());
  return lastSections();
};
const ids = (list) => list.map(({ id }) => id);

it('starts a new page with the standard sections', async () => {
  service.getPage.mockResolvedValue({ ...INFO, page: null, standard: STANDARD, inherited: null });
  open();
  expect(ids(await save())).toEqual(['standard']);
});

it('explains a standard page, and offers the settings of its buttons', async () => {
  service.getPage.mockResolvedValue({
    title: 'Standard page of services',
    path: null,
    isReachable: true,
    page: { ...PAGE, isPublished: false, document: { type: 'page', sections: [newSection('cta')] } },
    standard: STANDARD,
    inherited: null,
  });
  open('/editor?kind=SERVICE_TEMPLATE');
  expect(await screen.findByText(/Check these texts and publish them/)).toBeTruthy();
  expect(service.getPage.mock.calls[0][0]).toEqual({ kind: 'SERVICE_TEMPLATE' });
  fireEvent.click(await button(/^Apply Now and Contact/));
  fireEvent.click(screen.getByLabelText(/Show “Contact us”/));
  expect((await save())[0]).toMatchObject({ showsApply: true, showsContact: false });
});

it('adds, moves, hides, duplicates, deletes and restores sections', async () => {
  open();
  fireEvent.click(await button('Move Our text down'));
  expect(ids(await save())).toEqual(['faqs', 'text', 'hero']);

  fireEvent.click(await button('Hide Frequently asked questions'));
  expect((await save())[0].isVisible).toBe(false);

  fireEvent.click(await button('Duplicate Our text'));
  const [, original, copy] = await save();
  expect(copy).toMatchObject({ title: 'Our text', text: original.text });
  expect(copy.id).not.toBe('text');

  // The copy is selected, so this deletes the copy.
  fireEvent.click(await button('Delete Our text'));
  expect(ids(await save())).toEqual(['faqs', 'text', 'hero']);

  fireEvent.click(await button('Add a section'));
  fireEvent.click(await button(/^Benefits and why choose us/));
  // Below the selected section, which is the one after the deleted copy.
  expect((await save()).map(({ type }) => type)).toEqual(['faqs', 'rich-text', 'hero', 'benefits']);
});

it('edits the settings and the repeating entries of a section', async () => {
  open();
  fireEvent.click(await button(/^Frequently asked questions/));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Ask away' } });
  fireEvent.click(await button('Add a question'));
  fireEvent.change(screen.getByLabelText('Question'), { target: { value: 'How long?' } });
  fireEvent.change(screen.getByLabelText('Answer'), { target: { value: 'A week' } });
  fireEvent.click(await button('Duplicate How long?'));
  fireEvent.click(await button('Add a button'));
  fireEvent.change(screen.getByLabelText('Button text'), { target: { value: 'Apply' } });
  const link = screen.getByLabelText('Link');
  fireEvent.change(link, { target: { value: 'javascript:x' } });
  expect(link.getAttribute('aria-invalid')).toBe('true');
  fireEvent.change(link, { target: { value: 'example.com' } });
  fireEvent.blur(link);
  fireEvent.change(screen.getByLabelText('Background'), { target: { value: 'dark' } });

  const section = (await save())[1];
  expect(section).toMatchObject({
    title: 'Ask away',
    items: [{ title: 'How long?', text: 'A week' }, { title: 'How long?', text: 'A week' }],
    buttons: [{ label: 'Apply', href: 'https://example.com' }],
    background: { style: 'dark' },
  });
  expect(new Set(ids(section.items)).size).toBe(2);
});

it('starts from a copy of the inherited page', async () => {
  service.getPage.mockResolvedValue({ ...INFO, page: null, standard: STANDARD, inherited: INHERITED });
  service.getPageDocument.mockResolvedValue({ document: pageOf('General text') });
  open();
  fireEvent.click(await button('Start from a copy of it'));
  expect(await screen.findByText('General text')).toBeTruthy();
  await waitFor(() => expect(service.savePage).toHaveBeenCalled());
  expect(service.savePage.mock.lastCall[0]).toMatchObject({
    version: 0,
    event: 'COPIED',
    isDraftKept: true,
  });
});

it('puts an imported Word document into the text of a section as a draft', async () => {
  service.importWordFile.mockResolvedValue({ html: '<h2>From Word</h2>', skippedImages: 0 });
  open();
  fireEvent.click(await button('Import Word'));
  const input = screen.getByLabelText('Word document');
  fireEvent.change(input, { target: { files: [new File(['x'], 'old.doc')] } });
  expect(await screen.findByText(/Choose a .docx file\. Open older/)).toBeTruthy();
  expect(service.importWordFile).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { files: [new File(['x'], 'new.docx')] } });
  expect(await screen.findByRole('heading', { name: 'From Word' })).toBeTruthy();
  await waitFor(() => expect(service.savePage.mock.lastCall?.[0].event).toBe('IMPORTED'));
  expect(JSON.stringify(lastSections()[0].text)).toContain('From Word');
});

it('asks which version to keep after a conflict', async () => {
  service.savePage.mockRejectedValueOnce(
    Object.assign(new Error('Changed'), { status: 409, code: 'CONFLICT' }),
  );
  open();
  await screen.findByText('Hello Kerala');
  fireEvent.click(await button('Save draft'));
  service.getPage.mockResolvedValue({ ...INFO, page: { ...PAGE, version: 9 }, standard: STANDARD, inherited: null });
  await waitFor(async () => expect((await button('Keep mine')).disabled).toBe(false));
  fireEvent.click(await button('Keep mine'));
  await waitFor(() => expect(service.savePage).toHaveBeenCalledTimes(2));
  expect(service.savePage.mock.lastCall[0]).toMatchObject({ version: 9, isDraftKept: true });
});
