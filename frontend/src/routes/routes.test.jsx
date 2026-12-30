import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { getAdminOverview } from '../services/analyticsService.js';
import * as legalizationService from '../services/legalizationService.js';
import { AuthContext } from '../context/authContext.js';
import { routes } from './routes.jsx';

vi.mock('../services/analyticsService.js', () => ({ getAdminOverview: vi.fn() }));
vi.mock('../services/legalizationService.js');

const EMPTY_OVERVIEW = {
  accounts: { SUPER_ADMIN: 1, STAFF: 0, TRAVEL_PARTNER: 0, CUSTOMER: 0 },
  attention: {
    apostilleEnquiries: 0,
    apostilleApplications: 0,
    partnerApprovals: 0,
    documentsToCheck: 0,
    unassignedApplications: 0,
    refundRequests: 0,
  },
  pipeline: { started: 0, collecting: 0, checking: 0, submitted: 0, decided: 0 },
  thisMonth: { received: 0, approved: 0, collected: 0 },
  dailyApplications: [],
  recentApplications: [],
};

// Pages load on demand, and the first import of a large one can take over a second.
configure({ asyncUtilTimeout: 4000 });

// jsdom does not implement scrolling.
beforeAll(() => vi.stubGlobal('scrollTo', vi.fn()));

const NO_CONTENT = { categories: [], sections: [], faqs: [], reviews: [], meta: null };
const DEGREE = {
  id: 's1',
  slug: 'degree-certificate',
  name: 'Degree Certificate',
  summary: 'A certificate',
  type: 'APOSTILLE',
  categoryId: 'c1',
  parentId: null,
  isFeatured: true,
  showInNav: true,
};

const section = (type, extra) => ({
  id: type,
  type,
  title: '',
  subtitle: '',
  description: '',
  icon: '',
  images: [],
  buttons: [],
  background: { style: 'none' },
  items: [],
  text: null,
  showsRecords: true,
  showsCalculator: true,
  showsForm: true,
  ...extra,
});
const STANDARD = [
  'hero', 'overview', 'related', 'eligibility', 'documents', 'steps', 'timeline', 'faqs', 'reviews',
  'contact',
].map((type) => section(type));

const SERVICE_PAGE = {
  ...DEGREE,
  hero: { title: DEGREE.name, summary: DEGREE.summary, description: null, image: null },
  place: null,
  combinations: [],
  documents: [],
  parent: null,
  children: [],
  countries: [],
  originCountries: [],
  states: [],
  cities: [],
  visaCategories: [],
  translationOptions: [],
  ...NO_CONTENT,
  fields: [],
  pageSections: STANDARD,
  quote: { isOffered: true, processingOptions: [], total: null },
};

function renderAt(path, role, auth) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ user: role ? { role } : null, isLoading: false, ...auth }}>
        <RouterProvider router={router} />
      </AuthContext>
    </QueryClientProvider>,
  );
}

const heading = (name) => screen.findByRole('heading', { name });

const DASHBOARDS = [
  ['/admin', ROLES.SUPER_ADMIN, 'Super Admin Dashboard'],
  ['/partner', ROLES.TRAVEL_PARTNER, 'Travel Partner Dashboard'],
  ['/customer', ROLES.CUSTOMER, 'Customer Dashboard'],
  ['/staff', ROLES.STAFF, 'Staff Dashboard'],
];

beforeEach(() => {
  getAdminOverview.mockResolvedValue(EMPTY_OVERVIEW);
  legalizationService.getLegalizationOverview.mockResolvedValue({
    services: [],
    ...NO_CONTENT,
  });
  legalizationService.getStatistics.mockResolvedValue({ totalServices: 0, pendingApplications: 7 });
});
afterEach(cleanup);

describe('routes', () => {
  it.each([
    ['/login', 'Login'],
    ['/register', 'Registration'],
    ['/unauthorized', 'Access denied'],
    ['/does-not-exist', 'Page not found'],
  ])('%s renders "%s"', async (path, title) => {
    renderAt(path);
    expect(await heading(title)).toBeTruthy();
  });

  it('updates the document list when another visa type is chosen', async () => {
    renderAt('/');
    expect(await screen.findByText('Hotel bookings')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Student' }));

    expect(await heading('Student visa')).toBeTruthy();
    expect(screen.getByText('Admission letter')).toBeTruthy();
    expect(screen.queryByText('Hotel bookings')).toBeNull();
  });

  it.each(DASHBOARDS)('%s renders for %s', async (path, role, title) => {
    renderAt(path, role);
    expect(await heading(title)).toBeTruthy();
  });

  it.each(DASHBOARDS.slice(1))('%s redirects signed-out visitors to login', async (path) => {
    renderAt(path);
    expect(await heading('Login')).toBeTruthy();
  });

  it('/admin shows its own sign-in form and reports a failed attempt', async () => {
    const login = vi.fn().mockRejectedValue(new Error('The email or password is incorrect'));
    renderAt('/admin', null, { login });
    expect(await heading('Admin sign in')).toBeTruthy();

    const credentials = { email: 'admin@example.com', password: 'wrong' };
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: credentials.email } });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: credentials.password },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByRole('alert')).textContent).toContain('incorrect');
    expect(login).toHaveBeenCalledWith(credentials);
  });

  it('summarises the work waiting for the admin', async () => {
    renderAt('/admin', ROLES.SUPER_ADMIN);
    expect(await heading('Nothing is waiting for you')).toBeTruthy();
    cleanup();

    getAdminOverview.mockResolvedValue({
      ...EMPTY_OVERVIEW,
      attention: { ...EMPTY_OVERVIEW.attention, documentsToCheck: 3, refundRequests: 1 },
    });
    renderAt('/admin', ROLES.SUPER_ADMIN);
    expect(await heading('4 things need your attention')).toBeTruthy();
  });

  it.each([
    ['/admin/applications', 'Applications'],
    ['/admin/settings', 'Settings'],
    ['/admin/unknown', 'Page not found'],
    ['/admin/legalization/unknown', 'Page not found'],
  ])('%s renders "%s" for the admin only', async (path, title) => {
    renderAt(path, ROLES.SUPER_ADMIN);
    expect(await heading(title)).toBeTruthy();
    cleanup();

    renderAt(path, ROLES.STAFF);
    expect(await heading('Access denied')).toBeTruthy();
  });

  it('links to legalization only when a service is shown', async () => {
    renderAt('/');
    expect(await screen.findByText('Hotel bookings')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Apostille' })).toBeNull();
    cleanup();

    legalizationService.getLegalizationOverview.mockResolvedValue({
      services: [DEGREE, { ...DEGREE, id: 's2', slug: 'transcript', name: 'Transcript', parentId: 's1' }],
      ...NO_CONTENT,
      categories: [{ id: 'c1', name: 'Educational', parentId: null }],
      sections: [{ id: 'i', type: 'INTRO', heading: 'Edited title', body: null, items: [] }],
    });
    renderAt('/legalization');
    expect(await heading('Edited title')).toBeTruthy();
    expect(await heading('Educational')).toBeTruthy();
    expect(screen.getByRole('link', { name: /^Degree Certificate.*Apostille/ })).toBeTruthy();

    const menu = screen.getByRole('button', { name: 'Apostille' });
    fireEvent.click(menu);
    expect(screen.getAllByRole('link', { name: 'Transcript' })).toHaveLength(2);
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.getAllByRole('link', { name: 'Transcript' })).toHaveLength(1);
    cleanup();

    renderAt('/');
    expect(await heading('Document services')).toBeTruthy();
  });

  it('shows the price for the chosen document', async () => {
    legalizationService.getLegalizationService.mockResolvedValue({
      ...SERVICE_PAGE,
      children: [{ ...DEGREE, id: 's2', slug: 'transcript', name: 'Transcript' }],
      states: [{ id: 'k1', name: 'Kerala' }],
      reviews: [{ id: 'r', customerName: 'Asha', rating: 4, text: 'Helpful' }],
      fields: [{ id: 'f1', label: 'Passport copy', helpText: null, isRequired: true }],
    });
    legalizationService.getLegalizationQuote.mockImplementation(async (slug, { stateId }) => ({
      isOffered: true,
      processingOptionId: 't1',
      processingOptions: [{ id: 't1', name: 'Standard', daysMin: 3, daysMax: 5, total: null }],
      ...(stateId === 'k1'
        ? {
            currency: 'INR',
            lines: [
              { name: 'Service fee', per: 'DOCUMENT', quantity: 2, amount: '1500.00' },
              { name: 'Courier', per: 'APPLICATION', quantity: 1, amount: '0.00' },
            ],
            subtotal: '1500.00',
            discounts: [{ name: 'Welcome', amount: '100.00' }],
            taxes: [{ name: 'GST', rate: '18', amount: '150.50' }],
            total: '1550.50',
          }
        : { total: null }),
    }));
    legalizationService.sendEnquiry.mockResolvedValue({ total: '1600.00', currency: 'INR' });
    renderAt('/legalization/degree-certificate');
    expect(await screen.findByRole('button', { name: 'Request Custom Quote' })).toBeTruthy();
    expect(screen.queryByText('₹0')).toBeNull();
    expect(screen.getByText('Passport copy')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('State that issued it'), { target: { value: 'k1' } });
    expect(await screen.findByText('₹1,550.50')).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Standard, 3 to 5 days' })).toBeTruthy();
    expect(screen.getByText('Service fee for 2 documents')).toBeTruthy();
    expect(screen.getByText('−₹100')).toBeTruthy();
    expect(screen.getByText('GST (18%)')).toBeTruthy();
    expect(screen.queryByText('Courier')).toBeNull();
    expect(screen.getByLabelText('4 out of 5')).toBeTruthy();

    // Only the choices are sent. The price that is shown afterwards comes from the server.
    fireEvent.click(screen.getByRole('button', { name: 'Continue with this price' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText(/We saved your price of ₹1,600/)).toBeTruthy();
    const [sent] = legalizationService.sendEnquiry.mock.lastCall;
    expect(sent).toMatchObject({
      kind: 'QUOTE',
      service: 'degree-certificate',
      stateId: 'k1',
      processingOptionId: 't1',
      documentCount: '1',
    });
    expect(sent).not.toHaveProperty('total');

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send question' }));
    expect(await screen.findByText(/We have received your question/)).toBeTruthy();
    expect(legalizationService.sendEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Ravi', service: 'degree-certificate', website: '' }),
    );
  });

  it('opens the page of a combination with its places filled in', async () => {
    const uae = { id: 'u', name: 'UAE', slug: 'uae', isoCode: 'AE', flag: null, image: null };
    legalizationService.getLegalizationService.mockResolvedValue({
      ...SERVICE_PAGE,
      hero: { ...SERVICE_PAGE.hero, title: 'Degree for the UAE' },
      place: {
        destination: { ...uae, requirements: 'Embassy stamp', legalizationType: 'ATTESTATION' },
        originName: 'Kerala, India',
        originPath: 'kerala',
        choices: { countryId: 'u', originCountryId: 'i', stateId: 'k', cityId: null },
      },
      combinations: [{ path: 'uae/india/kerala/kochi', name: 'Kochi, Kerala, India' }],
      documents: [{ id: 'd', name: 'Original degree', description: null, isRequired: true }],
      countries: [uae],
      originCountries: [{ id: 'i', name: 'India' }],
      states: [{ id: 'k', name: 'Kerala', countryId: 'i' }],
    });
    legalizationService.getLegalizationQuote.mockResolvedValue({
      isOffered: true,
      processingOptions: [],
      total: null,
    });
    renderAt('/legalization/degree-certificate/uae/india/kerala');
    expect(await heading('Degree for the UAE')).toBeTruthy();
    expect(legalizationService.getLegalizationService).toHaveBeenLastCalledWith(
      'degree-certificate',
      expect.objectContaining({ destination: 'uae', originCountry: 'india', state: 'kerala' }),
      expect.anything(),
    );
    expect(screen.getByText('Embassy stamp')).toBeTruthy();
    expect(screen.getByText('Original degree')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Kerala, India' }).getAttribute('href')).toBe(
      '/issued-in/kerala',
    );
    expect(screen.getByRole('link', { name: 'Kochi, Kerala, India' }).getAttribute('href')).toBe(
      '/legalization/degree-certificate/uae/india/kerala/kochi',
    );
    expect(screen.getByLabelText('State that issued it').value).toBe('k');
    expect(screen.getByLabelText('Country where you will use it').value).toBe('u');
  });

  it.each([
    ['/destinations/uae', 'countries', 'uae'],
    ['/issued-in/kerala', 'states', 'kerala'],
    ['/issued-in/kerala/kochi', 'cities', 'kochi'],
  ])('%s shows the services for that place', async (path, kind, slug) => {
    legalizationService.getLegalizationPlace.mockResolvedValue({
      name: 'The place',
      slug,
      isoCode: 'AE',
      country: { name: 'India' },
      services: [DEGREE],
      meta: { title: 'T' },
      kind,
      choices: { countryId: 'u' },
      pageSections: STANDARD,
    });
    renderAt(path);
    expect(await heading('The place')).toBeTruthy();
    expect(legalizationService.getLegalizationPlace).toHaveBeenLastCalledWith(
      kind,
      slug,
      expect.anything(),
    );
    expect(screen.getByRole('link', { name: /Degree Certificate/ })).toBeTruthy();
  });

  it('opens Apostille Management from the menu', async () => {
    renderAt('/admin', ROLES.SUPER_ADMIN);
    const toggle = await screen.findByRole('button', { name: 'Apostille Management' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: 'SEO Management' })).toBeNull();

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }));
    expect(await heading('Overview')).toBeTruthy();
    expect(await screen.findByText('7')).toBeTruthy();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it.each(DASHBOARDS)('%s denies every role except %s', async (path, allowedRole) => {
    for (const role of Object.values(ROLES).filter((item) => item !== allowedRole)) {
      renderAt(path, role);
      expect(await heading('Access denied')).toBeTruthy();
      cleanup();
    }
  });
});
