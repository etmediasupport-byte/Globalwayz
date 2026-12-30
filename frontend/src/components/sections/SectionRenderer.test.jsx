import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { SECTION_TYPES } from '../../constants/sectionTypes.js';
import * as legalizationService from '../../services/legalizationService.js';
import { placePageData, servicePageData } from './pageData.jsx';
import { SECTIONS } from './registry.js';
import { SectionRenderer } from './SectionRenderer.jsx';

vi.mock('../../services/legalizationService.js');
afterEach(cleanup);

const EMPTY = {
  title: '',
  subtitle: '',
  description: '',
  icon: '',
  images: [],
  buttons: [],
  background: { style: 'none', color: '', image: '' },
  items: [],
  text: null,
  showsRecords: true,
  showsCalculator: true,
  showsForm: true,
  showsApply: true,
  showsContact: true,
};
const sections = (...list) =>
  list.map((section, index) => ({ ...EMPTY, id: `s${index}`, ...section }));

const SERVICE = {
  id: 's',
  slug: 'degree',
  name: 'Degree',
  type: 'APOSTILLE',
  hero: { title: 'Degree', summary: 'Summary', description: null, image: null },
  place: null,
  children: [],
  combinations: [],
  sections: [],
  steps: [],
  documents: [],
  fields: [],
  faqs: [],
  reviews: [],
  quote: { isOffered: true, total: null, processingOptions: [] },
  countries: [],
  originCountries: [],
  states: [],
  cities: [],
  visaCategories: [],
  translationOptions: [],
};
const DESTINATION = {
  id: 'u',
  kind: 'countries',
  slug: 'uae',
  name: 'UAE',
  isoCode: 'AE',
  requirements: 'Embassy stamp',
  steps: [{ id: 'n', stepNumber: 4, title: 'Embassy visit', description: null }],
  documents: [],
  faqs: [],
  reviews: [],
  services: [
    { id: 's', name: 'Degree', slug: 'degree/uae', type: 'APOSTILLE' },
    { id: 't', name: 'Transcript', slug: 'transcript', type: 'APOSTILLE' },
  ],
  choices: { countryId: 'u' },
};

function show(list, data = servicePageData(SERVICE)) {
  legalizationService.getLegalizationOverview.mockResolvedValue({ services: [] });
  legalizationService.getLegalizationEstimate.mockResolvedValue({ quote: SERVICE.quote, fields: [] });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SectionRenderer sections={sections(...list)} data={data} />
      </MemoryRouter>
    </QueryClientProvider>,
  ).container;
}
const shown = (container) => [...container.querySelectorAll('section')].map(({ id }) => id);

it('knows every type of the page builder', () => {
  expect(['hero', ...Object.keys(SECTIONS)].toSorted()).toEqual(
    SECTION_TYPES.map(({ id }) => id).toSorted(),
  );
});

it('shows the sections in their order, and nothing at all for empty or unknown ones', () => {
  const container = show([
    { type: 'contact' },
    { type: 'hero' },
    ...SECTION_TYPES.filter(({ id }) => !['hero', 'contact'].includes(id)).map(({ id }) => ({
      type: id,
      // A title alone would only be a heading above nothing.
      title: 'Only a title',
    })),
    { type: 'from-the-future', description: 'x' },
    { type: 'faqs', items: [{ id: 'q', title: 'How long?', text: 'A week' }] },
  ]);
  // Without a price, the pricing section offers a custom quote. The faqs without questions come first.
  expect(shown(container)).toEqual(['contact', 'hero', 'pricing', 'cta', 'faqs-2']);
  expect(container.querySelectorAll(':scope > :not(script)')).toHaveLength(5);
  expect(screen.getAllByRole('heading', { level: 1 }).map((item) => item.textContent)).toEqual(['Degree']);
});

it('describes the page and its questions for search engines, without letting a text end the script', () => {
  const container = show([
    { type: 'faqs', items: [{ id: 'q', title: 'Safe?', text: '</script><b>No</b>' }] },
  ]);
  const script = container.querySelector('script');
  expect(script.innerHTML).not.toContain('<');
  const [crumbs, faqs] = JSON.parse(script.textContent)['@graph'];
  expect(crumbs.itemListElement.map(({ name }) => name)).toEqual(['Home', 'All services', 'Degree']);
  expect(crumbs.itemListElement[2].item).toMatch(/^http.*\/legalization\/degree$/);
  expect(faqs.mainEntity[0].acceptedAnswer.text).toBe('</script><b>No</b>');
  cleanup();
  expect(
    show([{ type: 'hero' }], servicePageData(SERVICE, { isPreview: true })).querySelector('script'),
  ).toBeNull();
});

it('leads to the calculator and form of the page, or to their own pages without them', () => {
  const links = () =>
    ['Apply now', 'Contact us'].map((name) =>
      screen.queryByRole('link', { name })?.getAttribute('href'),
    );
  show([{ type: 'hero' }, { type: 'cta' }, { type: 'contact' }]);
  expect(links()).toEqual(['/#hero', '/#contact']);
  cleanup();
  show([{ type: 'hero', showsCalculator: false }, { type: 'cta' }]);
  expect(links()).toEqual(['/apply', '/contact']);
  cleanup();
  show([{ type: 'cta', showsApply: false }]);
  expect(links()).toEqual([undefined, '/contact']);
});

it('shows the price, the time and the documents at a glance, only when they are known', () => {
  const option = { currency: 'INR', total: '2000.00' };
  const { facts } = servicePageData({
    ...SERVICE,
    documents: [{ isRequired: true }, { isRequired: false }],
    quote: {
      isOffered: true,
      total: '1500.00',
      currency: 'INR',
      processingOptions: [
        { ...option, id: 'a', daysMin: 5, daysMax: 8 },
        { ...option, id: 'b', daysMin: 2, daysMax: 3 },
      ],
    },
  });
  expect(facts.map(({ value }) => value)).toEqual(['₹1,500', '2 to 8 days', 1]);
  expect(servicePageData(SERVICE).facts).toEqual([]);
  expect(servicePageData({ ...SERVICE, quote: { isOffered: false } }).facts).toEqual([]);
});

it('links to related services', () => {
  show(
    [{ type: 'related' }],
    servicePageData({
      ...SERVICE,
      related: [{ id: 'm', name: 'Marksheet', slug: 'marksheet/uae', type: 'APOSTILLE' }],
    }),
  );
  expect(screen.getByRole('heading', { name: 'Similar services' })).toBeTruthy();
  expect(screen.getByRole('link', { name: /Marksheet/ }).getAttribute('href')).toBe(
    '/legalization/marksheet/uae',
  );
});

it('keeps a title for the page when there is no hero', () => {
  show([{ type: 'faqs' }]);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Degree');
});

it('fills sections with managed records first, and then their own entries', () => {
  const data = servicePageData({
    ...SERVICE,
    faqs: [{ id: 'f', question: 'Managed?', answer: 'Yes', answerHtml: '<p><b>Yes</b></p>' }],
    documents: [
      {
        id: 'd',
        name: 'Degree copy',
        description: null,
        isRequired: false,
        acceptedFormats: ['PDF', 'JPG'],
        sampleFile: 'x.pdf',
      },
    ],
    steps: [
      { id: 'x', stepNumber: null, title: 'Send it', description: 'By post', duration: '1 day' },
    ],
    quote: {
      isOffered: true,
      currency: 'INR',
      total: '1500.00',
      lines: [{ name: 'Service fee', per: 'DOCUMENT', quantity: 1, amount: '1500.00' }],
      discounts: [],
      taxes: [],
      processingOptions: [
        { id: 't', name: 'Express', daysMin: 2, daysMax: 3, total: '2200.00', currency: 'INR' },
      ],
    },
  });
  const own = { items: [{ id: 'o', title: 'Own?', text: 'Also' }] };
  const container = show(
    [
      { type: 'faqs', ...own },
      { type: 'faqs', ...own, showsRecords: false },
      { type: 'documents' },
      { type: 'steps' },
      { type: 'timeline' },
      { type: 'pricing', items: [{ id: 'p', title: 'Courier', text: '', price: 'Free' }] },
    ],
    data,
  );
  const questions = (id) =>
    [...container.querySelectorAll(`#${id} summary`)].map((item) => item.textContent);
  expect(questions('faqs')).toEqual(['Managed?', 'Own?']);
  expect(questions('faqs-2')).toEqual(['Own?']);
  expect(screen.getByText('(optional)')).toBeTruthy();
  expect(container.querySelector('#faqs .rich-content').innerHTML).toBe('<p><b>Yes</b></p>');
  expect(screen.getByText('Accepted: PDF, JPG')).toBeTruthy();
  expect(screen.getByRole('link', { name: /See a sample/ }).getAttribute('href')).toMatch(/x\.pdf$/);
  expect(screen.getByRole('heading', { level: 3, name: 'Send it' })).toBeTruthy();
  expect(screen.getByText('1 day')).toBeTruthy();
  expect(screen.getByText('2 to 3 days')).toBeTruthy();
  expect(screen.getByText('₹2,200 in total for 1 document')).toBeTruthy();
  expect(screen.getAllByText('₹1,500')).toHaveLength(2);
  expect(screen.getByText('Free')).toBeTruthy();
});

it('shows the steps of a place with their own numbers', () => {
  show([{ type: 'steps' }], placePageData(DESTINATION));
  expect(screen.getByRole('heading', { name: 'Embassy visit' }).closest('li').textContent).toMatch(/^4/);
});

it('says where reviews come from, and calls only customers verified', () => {
  const review = { rating: 5, text: 'Good', image: null, reviewDate: '2026-05-04', about: '' };
  const data = servicePageData({
    ...SERVICE,
    reviews: [
      { ...review, id: '1', customerName: 'Asha', isVerified: true, about: 'Degree, UAE' },
      { ...review, id: '2', customerName: 'Ravi', sourceName: 'Google', sourceUrl: 'https://g.example/' },
      { ...review, id: '3', customerName: 'Meena' },
    ],
  });
  // Typed into the page before reviews were managed.
  const items = [{ id: 'old', title: 'Nobody', rating: 5, text: 'Made up' }];
  show([{ type: 'reviews', items }], data);
  const [asha, ravi, meena] = screen.getAllByRole('listitem').map((item) => item.textContent);
  expect(asha).toContain('Verified customer');
  expect(asha).toContain('Degree, UAE');
  expect(ravi + meena).not.toContain('Verified');
  expect(screen.getByRole('link', { name: 'From Google' }).getAttribute('rel')).toContain('nofollow');
  expect(screen.queryByText('Made up')).toBeNull();
});

it('leaves out records without published content', () => {
  const container = show(['faqs', 'steps', 'documents', 'reviews'].map((type) => ({ type })));
  expect(container.querySelector('section')).toBeNull();
});

it('opens links of buttons in the right way', () => {
  const button = (href, extra) => ({ id: href, label: href, href, style: 'primary', ...extra });
  show([
    {
      type: 'rich-text',
      buttons: [button('#contact'), button('https://a.example', { isNewTab: true }), button('tel:+911')],
    },
  ]);
  expect(screen.getByRole('link', { name: '#contact' }).getAttribute('href')).toBe('/#contact');
  expect(screen.getByRole('link', { name: 'https://a.example' }).rel).toBe('noopener noreferrer');
  expect(screen.getByRole('link', { name: 'tel:+911' }).getAttribute('href')).toBe('tel:+911');
});

it('shows the same sections on the page of a place, where the calculator asks for the service', async () => {
  legalizationService.getLegalizationService.mockResolvedValue({
    ...SERVICE,
    countries: [{ id: 'u', name: 'UAE' }],
  });
  const container = show(
    [{ type: 'hero' }, { type: 'related' }, { type: 'eligibility' }, { type: 'pricing' }],
    placePageData(DESTINATION),
  );
  expect(shown(container)).toEqual(['hero', 'related', 'eligibility']);
  expect(screen.getByRole('heading', { name: 'Requirements for UAE' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'degree' } });
  await waitFor(() => expect(legalizationService.getLegalizationEstimate).toHaveBeenCalled());
  expect(legalizationService.getLegalizationEstimate.mock.lastCall.slice(0, 2)).toMatchObject([
    'degree',
    { countryId: 'u' },
  ]);
});

it('never sends a question from the preview', async () => {
  show([{ type: 'contact' }], servicePageData(SERVICE, { isPreview: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Send question' }));
  expect(await screen.findByText(/This is a preview/)).toBeTruthy();
  expect(legalizationService.sendEnquiry).not.toHaveBeenCalled();
});
