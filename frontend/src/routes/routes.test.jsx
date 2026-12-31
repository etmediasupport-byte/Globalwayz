import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { getAdminOverview } from '../services/analyticsService.js';
import { getSiteMenu } from '../services/navigationService.js';
import { listCases } from '../services/casesService.js';
import { listOwn } from '../services/trackingService.js';
import * as legalizationService from '../services/legalizationService.js';
import { AuthContext } from '../context/authContext.js';
import { routes } from './routes.jsx';

vi.mock('../services/analyticsService.js', () => ({ getAdminOverview: vi.fn() }));
vi.mock('../services/legalizationService.js');
vi.mock('../services/navigationService.js');
vi.mock('../services/casesService.js');
vi.mock('../services/trackingService.js');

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

const NO_CONTENT = { categories: [], sections: [], steps: [], faqs: [], reviews: [], meta: null };
const DEGREE = {
  id: 's1',
  slug: 'degree-certificate',
  name: 'Degree Certificate',
  summary: 'A certificate',
  type: 'APOSTILLE',
  categoryId: 'c1',
  parentId: null,
  isFeatured: true,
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
  showsApply: true,
  showsContact: true,
  ...extra,
});
const STANDARD = [
  'hero', 'overview', 'documents', 'eligibility', 'steps', 'timeline', 'faqs', 'reviews', 'related',
  'cta', 'contact',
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
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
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
  ['/customer', ROLES.CUSTOMER, 'Your quotations and applications'],
  ['/staff', ROLES.STAFF, 'Your work'],
];

beforeEach(() => {
  getSiteMenu.mockResolvedValue([]);
  getAdminOverview.mockResolvedValue(EMPTY_OVERVIEW);
  listCases.mockResolvedValue({ items: [], total: 0, page: 1, pageCount: 1 });
  listOwn.mockResolvedValue({ emails: [], items: [] });
  legalizationService.getReferences.mockResolvedValue({});
  legalizationService.getLegalizationOverview.mockResolvedValue({
    services: [],
    ...NO_CONTENT,
  });
  legalizationService.getLegalizationEstimate.mockResolvedValue({
    quote: { isOffered: true, processingOptions: [], total: null },
    fields: [],
  });
  legalizationService.getStatistics.mockResolvedValue({ totalServices: 0, pendingApplications: 7 });
});
afterEach(cleanup);

describe('routes', () => {
  it.each([
    ['/login', 'Log in'],
    ['/register', 'Your account'],
    ['/track', 'Track your application'],
    ['/unauthorized', 'Access denied'],
    ['/contact', 'Contact us'],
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
    expect(await heading('Log in')).toBeTruthy();
  });

  it('returns to the page that asked for the sign-in, but only if the role may open it', async () => {
    const open = (role) => {
      const router = createMemoryRouter(routes, {
        initialEntries: [{ pathname: '/login', state: { from: { pathname: '/staff', search: '?x=1' } } }],
      });
      render(
        <QueryClientProvider client={new QueryClient()}>
          <AuthContext value={{ user: { role }, isLoading: false }}>
            <RouterProvider router={router} />
          </AuthContext>
        </QueryClientProvider>,
      );
      return router;
    };
    const staff = open(ROLES.STAFF);
    expect(await heading('Your work')).toBeTruthy();
    expect(staff.state.location.search).toBe('?x=1');
    cleanup();

    const customer = open(ROLES.CUSTOMER);
    expect(await heading('Your quotations and applications')).toBeTruthy();
    expect(customer.state.location.pathname).toBe('/customer');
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
    expect(screen.queryByRole('heading', { name: 'Document services' })).toBeNull();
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
    expect(screen.getByRole('link', { name: 'Transcript' })).toBeTruthy();
    cleanup();

    renderAt('/');
    expect(await heading('Document services')).toBeTruthy();
  });

  it('shows a card with price and time for every destination', async () => {
    const country = (id, extra) => ({
      ...{ id, name: id, slug: id, isoCode: 'AE', flag: null, image: null, price: null, time: null },
      ...extra,
    });
    legalizationService.getLegalizationOverview.mockResolvedValue({
      services: [DEGREE],
      ...NO_CONTENT,
      destinations: [
        country('uae', {
          price: { total: '2500.00', currency: 'INR' },
          time: { daysMin: 5, daysMax: 7 },
        }),
        country('peru'),
      ],
    });
    renderAt('/legalization');
    const uae = await screen.findByRole('link', { name: /uae.*5 to 7 days.*₹2,500/ });
    expect(uae.getAttribute('href')).toBe('/destinations/uae');
    expect(screen.getByRole('link', { name: /peru.*On request/ })).toBeTruthy();
  });

  it('shows the managed content of a service and sends questions', async () => {
    legalizationService.getLegalizationService.mockResolvedValue({
      ...SERVICE_PAGE,
      reviews: [{ id: 'r', customerName: 'Asha', rating: 4, text: 'Helpful', reviewDate: '2026-05-04' }],
      fields: [
        { id: 'f1', type: 'DOCUMENT', label: 'Passport copy', helpText: null, isRequired: true },
        { id: 'f2', type: 'TEXT', label: 'Nickname', helpText: null, isRequired: true },
      ],
    });
    renderAt('/legalization/degree-certificate');
    expect(await screen.findByText('Passport copy')).toBeTruthy();
    expect(screen.queryByText('Nickname')).toBeNull();
    expect(screen.getByLabelText('4 out of 5')).toBeTruthy();
    expect(heading('Get Instant Quote and Timeline')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ravi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send question' }));
    expect(await screen.findByText(/We have received your question/)).toBeTruthy();
    expect(legalizationService.sendEnquiry).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Ravi', service: 'degree-certificate', website: '' }),
    );
  });

  it('starts an application with a quote once there are services', async () => {
    renderAt('/apply');
    expect(await screen.findByText(/You cannot apply online yet/)).toBeTruthy();
    cleanup();

    legalizationService.getLegalizationOverview.mockResolvedValue({
      ...NO_CONTENT,
      services: [DEGREE, { ...DEGREE, id: 's2', slug: 'transcript', name: 'Transcript' }],
    });
    renderAt('/apply');
    const service = await screen.findByLabelText('Service');
    expect([...service.options].map(({ text }) => text)).toContain('Transcript');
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
      state: kind === 'cities' ? { name: 'Kerala', slug: 'kerala', country: { name: 'India' } } : null,
      faqs: [],
      steps: [],
      documents: [],
      reviews: [],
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
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getByText('The place').getAttribute('aria-current')).toBe('page');
    expect(trail.queryAllByRole('link', { name: 'Kerala' })).toHaveLength(
      kind === 'cities' ? 1 : 0,
    );
  });

  it.each([
    ['/legalization/degree', { status: 404, code: 'NOT_FOUND' }, 'Page not found'],
    ['/legalization/degree', { status: 404, code: 'PAGE_UNAVAILABLE' }, 'Not available at the moment'],
    ['/legalization/degree', { status: 403 }, 'This page could not be loaded'],
    ['/destinations/uae', { status: 404, code: 'PAGE_UNAVAILABLE' }, 'Not available at the moment'],
  ])('%s explains the answer %j', async (path, answer, title) => {
    const error = Object.assign(new Error('No'), answer);
    legalizationService.getLegalizationService.mockRejectedValue(error);
    legalizationService.getLegalizationPlace.mockRejectedValue(error);
    renderAt(path);
    expect(await screen.findByRole('status', { name: 'Loading the page' })).toBeTruthy();
    expect(await screen.findByText(title)).toBeTruthy();
  });

  it('offers the service for other places when a combination is not available', async () => {
    legalizationService.getLegalizationService.mockRejectedValue(
      Object.assign(new Error('No'), { status: 404, code: 'PAGE_UNAVAILABLE' }),
    );
    renderAt('/legalization/degree/uae');
    const link = await screen.findByRole('link', { name: 'See this service for other places' });
    expect(link.getAttribute('href')).toBe('/legalization/degree');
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
