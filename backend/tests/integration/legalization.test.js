import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/legalization/legalization.repository.js');
// No form templates, so the questions of the service are used.
vi.mock('../../src/modules/legalization/forms.repository.js', () => ({
  findAssignedForms: async () => [],
}));
vi.mock('../../src/modules/legalization/applications.repository.js');
vi.mock('../../src/modules/cms/cms.repository.js');

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { isOffered, whyHidden } = await import('../../src/modules/legalization/legalization.places.js');
const { fillTemplate } = await import('../../src/modules/legalization/legalization.notifications.js');
const { checkAnswers } = await import('../../src/modules/legalization/applications.validation.js');
const { applyPageMeta } = await import('../../src/middlewares/serveFrontend.js');
const { getPageMeta } = await import('../../src/modules/legalization/legalization.service.js');
const pages = await import('../../src/modules/cms/cms.repository.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');

const ADMIN = '/api/v1/legalization/admin';
const ID = '0b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11';
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });
const prismaError = (code) =>
  Object.assign(new Error('db'), { name: 'PrismaClientKnownRequestError', code });

beforeEach(() => {
  vi.resetAllMocks();
  repository.listItems.mockResolvedValue({ items: [], total: 0 });
  pages.findPublished.mockResolvedValue([]);
  repository.createItem.mockImplementation(async (resource, data) => data);
  repository.findItem.mockResolvedValue({ id: ID, archivedAt: new Date() });
  repository.createRows.mockImplementation(async (entries) =>
    entries.reduce((total, { rows }) => total + rows.length, 0),
  );
  applications.listApplications.mockResolvedValue({ items: [], total: 0 });
  applications.listEnquiries.mockResolvedValue({ items: [], total: 0 });
});

describe('access', () => {
  it.each([
    [null, 401, 401],
    ['CUSTOMER', 403, 403],
    ['TRAVEL_PARTNER', 403, 403],
    ['STAFF', 200, 403],
    ['SUPER_ADMIN', 200, 201],
  ])('%s: list %i, create %i', async (role, list, create) => {
    as(role);
    expect((await request(app).get(`${ADMIN}/categories`)).status).toBe(list);
    const response = await request(app).post(`${ADMIN}/categories`).send({ name: 'Personal' });
    expect(response.status).toBe(create);
  });

  it.each([
    ['put', ''],
    ['delete', ''],
    ['patch', '/status'],
    ['patch', '/archive'],
  ])('staff cannot %s', async (method, suffix) => {
    as('STAFF');
    const response = await request(app)[method](`${ADMIN}/categories/${ID}${suffix}`).send({});
    expect(response.status).toBe(403);
  });
});

describe('customer details', () => {
  it.each([
    [null, 401],
    ['CUSTOMER', 403],
    ['TRAVEL_PARTNER', 403],
    ['STAFF', 200],
    ['SUPER_ADMIN', 200],
  ])('%s gets %i', async (role, status) => {
    as(role);
    for (const path of ['applications', 'enquiries']) {
      expect((await request(app).get(`${ADMIN}/${path}`)).status).toBe(status);
    }
  });

  it('saves an enquiry but silently drops spam', async () => {
    applications.createEnquiry.mockResolvedValue({});
    const send = (extra) =>
      request(app)
        .post('/api/v1/legalization/enquiries')
        .send({ name: 'Asha', email: 'asha@example.com', message: 'Hello', ...extra });

    expect((await send({ website: 'spam' })).status).toBe(201);
    expect(applications.createEnquiry).not.toHaveBeenCalled();
    expect((await send({ email: 'wrong' })).status).toBe(422);
    expect((await send()).status).toBe(201);
    expect(applications.createEnquiry).toHaveBeenCalledTimes(1);
  });

  it('checks answers against the form fields', () => {
    const field = (id, type, extra) => ({ id, type, label: id, isRequired: true, ...extra });
    const fields = [
      field('name', 'TEXT'),
      field('copies', 'SELECT', { options: [{ id: 'o1', label: 'One' }] }),
      field('scan', 'FILE'),
      field('date', 'DATE', { isRequired: false }),
    ];
    const good = checkAnswers(fields, { name: 'Asha', copies: 'o1', unknown: 'x' });
    expect(good.problems).toEqual([]);
    expect(good.saved.map(({ value }) => value)).toEqual(['Asha', 'o1']);

    const bad = checkAnswers(fields, { copies: 'other', date: 'tomorrow' });
    expect(bad.problems.map((problem) => problem.field)).toEqual([
      'body.answers.name',
      'body.answers.copies',
      'body.answers.date',
    ]);
  });
});

describe('admin', () => {
  beforeEach(() => as('SUPER_ADMIN'));

  it.each(['unknown', 'constructor'])('rejects the resource "%s"', async (name) => {
    expect((await request(app).get(`${ADMIN}/${name}`)).status).toBe(404);
  });

  const SERVICE = { name: 'Café & Embassy', categoryId: ID, type: 'APOSTILLE', summary: 'Text' };

  it('creates a unique web address from the service name', async () => {
    const create = async (extra) =>
      (await request(app).post(`${ADMIN}/services`).send({ ...SERVICE, ...extra })).body.item?.slug;

    repository.findSlugsLike.mockResolvedValue([]);
    expect(await create({ slug: '' })).toBe('cafe-embassy');
    repository.findSlugsLike.mockResolvedValue(['cafe-embassy', 'cafe-embassy-2']);
    expect(await create()).toBe('cafe-embassy-3');
    expect(await create({ slug: 'my-own' })).toBe('my-own');
    repository.findSlugsLike.mockResolvedValue([]);
    expect(await create({ name: 'సేవ' })).toBe('service');
  });

  it('keeps the web address when it is left empty on saving', async () => {
    repository.findItem.mockResolvedValue({ id: ID, slug: 'old-link', archivedAt: null });
    await request(app).put(`${ADMIN}/services/${ID}`).send({ ...SERVICE, slug: '' });
    expect(repository.updateItem.mock.calls[0][2].slug).toBe('old-link');
  });

  it('refuses to nest a category inside its own subcategory', async () => {
    const child = '1b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11';
    repository.findItem.mockImplementation(async (resource, id) => ({
      id,
      archivedAt: null,
      parentId: id === child ? ID : null,
    }));
    const response = await request(app)
      .put(`${ADMIN}/categories/${ID}`)
      .send({ name: 'A', parentId: child });
    expect(response.status).toBe(422);
    expect(response.body.details[0].field).toBe('body.parentId');
  });

  it('changes several items at once, publishing only where it applies', async () => {
    repository.updateItems.mockResolvedValue(1);
    const bulk = (resource, action) =>
      request(app).post(`${ADMIN}/${resource}/bulk`).send({ ids: [ID], action });
    expect((await bulk('services', 'publish')).body.count).toBe(1);
    expect((await bulk('countries', 'activate')).status).toBe(200);
    expect((await bulk('countries', 'publish')).status).toBe(404);
    expect((await bulk('notifications', 'activate')).status).toBe(404);
    as('STAFF');
    expect((await bulk('services', 'publish')).status).toBe(403);
  });

  it('accepts only real images', async () => {
    const send = (content) =>
      request(app).post(`${ADMIN}/images`).attach('image', Buffer.from(content), 'photo.png');
    expect((await send('<svg onload="alert(1)">')).status).toBe(415);
    expect((await request(app).post(`${ADMIN}/images`)).status).toBe(400);
    as('STAFF');
    expect((await send('x')).status).toBe(403);
  });

  it('gives times for the same place the same key', async () => {
    const { body } = await request(app)
      .post(`${ADMIN}/processing-times`)
      .send({ serviceId: ID, processingOptionId: ID, stateId: '', countryId: ID, extraFee: '' });
    expect(body.item).toMatchObject({ scopeKey: `${ID}:-`, extraFee: null, daysMin: null });
  });

  it.each([
    ['processing-options', { name: 'Express', daysMin: '5', daysMax: '2' }, 'body.daysMax'],
    ['processing-options', { name: 'Express', daysMin: '', daysMax: 2 }, 'body.daysMin'],
    [
      'processing-times',
      { serviceId: ID, processingOptionId: ID, daysMin: '', daysMax: 2 },
      'body.daysMax',
    ],
    ['reviews', { customerName: 'A', text: 'B', rating: 6 }, 'body.rating'],
    ['fields', { type: 'SELECT', label: 'Copies' }, 'body.optionListId'],
    ['countries', { name: 'India', isoCode: 'IND' }, 'body.isoCode'],
  ])('rejects invalid %s', async (resource, data, field) => {
    const response = await request(app).post(`${ADMIN}/${resource}`).send(data);
    expect(response.status).toBe(422);
    expect(response.body.details[0].field).toBe(field);
  });

  it.each([
    ['P2002', 'post', '', 409, 'DUPLICATE'],
    ['P2003', 'post', '', 422, 'INVALID_REFERENCE'],
    ['P2003', 'delete', `/${ID}`, 409, 'IN_USE'],
    ['P2025', 'delete', `/${ID}`, 404, 'NOT_FOUND'],
  ])('turns database error %s on %s into a clear answer', async (code, method, path, status, name) => {
    repository.createItem.mockRejectedValue(prismaError(code));
    repository.deleteItem.mockRejectedValue(prismaError(code));
    const response = await request(app)[method](`${ADMIN}/categories${path}`).send({ name: 'A' });
    expect(response.status).toBe(status);
    expect(response.body.code).toBe(name);
  });
});

describe('archive', () => {
  beforeEach(() => as('SUPER_ADMIN'));

  it('deletes only what is archived, and edits only what is not', async () => {
    const url = `${ADMIN}/categories/${ID}`;
    expect((await request(app).put(url).send({ name: 'A' })).body.code).toBe('ARCHIVED');
    expect((await request(app).delete(url)).status).toBe(200);

    repository.findItem.mockResolvedValue({ id: ID, archivedAt: null });
    expect((await request(app).put(url).send({ name: 'A' })).status).toBe(200);
    expect((await request(app).delete(url)).body.code).toBe('NOT_ARCHIVED');
  });

  it('never adds or removes notification emails, and needs a team address', async () => {
    const url = `${ADMIN}/notifications`;
    expect((await request(app).post(url).send({ subject: 'A', body: 'B' })).status).toBe(404);
    expect((await request(app).delete(`${url}/${ID}`)).status).toBe(404);

    repository.findItem.mockResolvedValue({ event: 'ENQUIRY_TEAM', recipient: null });
    const response = await request(app).patch(`${url}/${ID}/status`).send({ isActive: true });
    expect(response.body.details[0].field).toBe('body.recipient');
  });
});

it('escapes page details before adding them to the HTML', () => {
  const html = '<title>Old</title><meta\n  name="description"\n  content="Old"\n/>';
  const page = applyPageMeta(html, { title: '</title><b>', description: '"$&"', isIndexed: false });
  expect(page).toContain('<title>&#60;/title&#62;&#60;b&#62;</title>');
  expect(page).toContain('content="&#34;$&#38;&#34;"');
  expect(page).toContain('noindex');
  expect(page).not.toContain('Old');
});

it('adds the address of the page, and what link previews show', () => {
  const page = applyPageMeta(
    '<meta name="description" content="Old" />',
    { title: 'T', description: 'D', isIndexed: true },
    'https://example.com/legalization/degree',
  );
  expect(page).toContain('<link rel="canonical" href="https://example.com/legalization/degree" />');
  expect(page).toContain('<meta property="og:title" content="T" />');
  expect(page).not.toContain('noindex');
});

it('knows the main page also without an SEO entry', async () => {
  repository.findActiveSeo.mockResolvedValue(null);
  expect(await getPageMeta('/legalization')).toBeUndefined();
  expect(await getPageMeta('/destinations/nowhere')).toBeNull();
});

it('fills in email templates', () => {
  expect(fillTemplate('Hi {{ name }}{{phone}}{{constructor}}', { name: 'Asha', phone: null })).toBe(
    'Hi Asha',
  );
});

describe('prices', () => {
  const LIVE = { isActive: true, isPublished: true, category: { isActive: true } };
  const place = (id, isActive = true) => ({ id, name: id, slug: id, isActive });
  const row = (countryId, stateId = null, extra) => ({
    isActive: true,
    isPublished: true,
    countryId,
    country: place(countryId),
    originCountryId: stateId && 'india',
    originCountry: stateId && place('india'),
    stateId,
    state: stateId && place(stateId),
    ...extra,
  });
  const offer = (mappings, extra) => ({ ...LIVE, mappings, hasMappings: mappings.length > 0, ...extra });

  it('offers a service by its lists until it has combinations', () => {
    expect(isOffered(offer([]), { countryId: 'x' })).toBe(true);
    expect(isOffered(offer([], { countries: [{ id: 'c' }] }), { countryId: 'x' })).toBe(false);
    expect(isOffered(offer([], { originCountries: [{ id: 'c' }] }), { originCountryId: 'x' })).toBe(false);
    expect(isOffered(offer([], { states: [{ id: 's' }] }), {})).toBe(true);

    const mapped = offer([row('uae'), row('france', 'kerala')]);
    expect(isOffered(mapped, {})).toBe(true);
    expect(isOffered(mapped, { countryId: 'peru' })).toBe(false);
    expect(isOffered(mapped, { countryId: 'uae', stateId: 'goa' })).toBe(true);
    expect(isOffered(mapped, { countryId: 'france' })).toBe(true);
    expect(isOffered(mapped, { countryId: 'france', stateId: 'goa' })).toBe(false);
  });

  it.each([
    ['a draft', row('uae', null, { isPublished: false }), {}],
    ['an inactive combination', row('uae', null, { isActive: false }), {}],
    ['an inactive destination', row('uae', null, { country: place('uae', false) }), {}],
    ['an inactive state', row('uae', 'goa', { state: place('goa', false) }), {}],
    ['a destination the service excludes', row('uae'), { countries: [{ id: 'france' }] }],
  ])('never offers %s', (name, mapping, service) => {
    expect(isOffered(offer([mapping], service), { countryId: 'uae' })).toBe(false);
    expect(whyHidden({ ...LIVE, ...service }, mapping)).toBeTruthy();
    expect(whyHidden(LIVE, row('uae', 'goa'))).toBeNull();
    expect(whyHidden({ ...LIVE, isPublished: false }, row('uae'))).toBe('The service is a draft');
  });

  it('hides services that are not published', async () => {
    repository.findVisibleServiceBySlug.mockResolvedValue(null);
    const response = await request(app).get('/api/v1/legalization/services/hidden/quote');
    expect(response.status).toBe(404);
  });
});

describe('combinations', () => {
  const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
  const [SERVICE, OTHER, UAE, FRANCE, INDIA, KERALA, GOA, KOCHI] = [1, 2, 3, 4, 5, 6, 7, 8].map(guid);

  beforeEach(() => {
    as('SUPER_ADMIN');
    repository.findState.mockImplementation(async (id) => ({ id, countryId: INDIA }));
    repository.findCity.mockImplementation(async (id) => ({ id, stateId: KERALA }));
  });
  const generate = (body) => request(app).post(`${ADMIN}/mappings/generate`).send(body);

  it('maps in bulk, using only the most specific issuing places', async () => {
    const response = await generate({
      serviceIds: [SERVICE, OTHER],
      countryIds: [UAE, FRANCE],
      originCountryIds: [INDIA],
      stateIds: [KERALA, GOA],
      cityIds: [KOCHI],
    });
    expect(response.body).toMatchObject({ created: 8, existing: 0 });
    const [[{ rows }]] = repository.createRows.mock.calls[0];
    expect(rows.slice(0, 2)).toMatchObject([
      { cityId: KOCHI, stateId: KERALA, originCountryId: INDIA, scopeKey: `${KOCHI}:-` },
      { stateId: GOA, originCountryId: INDIA, scopeKey: `${GOA}:-`, isPublished: false },
    ]);
  });

  it('refuses empty and very large selections, and staff', async () => {
    expect((await generate({ serviceIds: [SERVICE], countryIds: [] })).status).toBe(422);
    const many = Array.from({ length: 101 }, (_, index) => guid(100 + index));
    expect((await generate({ serviceIds: many, countryIds: many })).body.code).toBe('TOO_MANY');
    as('STAFF');
    expect((await generate({ serviceIds: [SERVICE], countryIds: [UAE] })).status).toBe(403);
  });

  it('stores a state with its country, and refuses a state of another country', async () => {
    const send = (body) =>
      request(app).post(`${ADMIN}/sections`).send({ type: 'TEXT', heading: 'H', body: 'B', ...body });
    const saved = await send({ serviceId: SERVICE, stateId: KERALA });
    expect(saved.body.item).toMatchObject({ stateId: KERALA, originCountryId: INDIA, countryId: null });
    const wrong = await send({ serviceId: SERVICE, stateId: KERALA, originCountryId: FRANCE });
    expect(wrong.body.details[0].field).toBe('body.stateId');
    expect((await send({ countryId: UAE })).body.details[0].field).toBe('body.serviceId');
  });

  it('duplicates a combination with its content, but never over existing content', async () => {
    repository.findItem.mockResolvedValue({ serviceId: SERVICE, countryId: UAE, originCountryId: null, stateId: null });
    repository.countItems.mockImplementation(async ({ model }) => (model === 'legalizationFaq' ? 1 : 0));
    repository.findRows.mockImplementation(async ({ model }) =>
      ['legalizationFaq', 'legalizationPrice'].includes(model)
        ? [{ id: 'old', serviceId: SERVICE, countryId: UAE, charges: [], startsOn: null }]
        : [],
    );
    const response = await request(app)
      .post(`${ADMIN}/mappings/${ID}/duplicate`)
      .send({ serviceId: SERVICE, countryId: FRANCE });
    expect(response.status).toBe(201);
    const entries = repository.createRows.mock.calls[0][0].filter(({ rows }) => rows.length > 0);
    expect(entries.map(({ resource }) => resource.model)).toEqual([
      'legalizationServiceMapping',
      'legalizationPrice',
    ]);
    expect(entries[1].rows[0]).toMatchObject({ id: undefined, countryId: FRANCE, charges: [] });
  });
});

describe('content inheritance', () => {
  const row = (id, countryId, stateId, extra) => ({
    id,
    countryId,
    stateId,
    originCountryId: stateId && 'india',
    ...extra,
  });
  const service = {
    id: 's',
    slug: 'degree',
    name: 'Degree',
    summary: 'Service summary',
    description: 'Service text',
    heroImage: null,
    parent: null,
  };
  const uae = { id: 'uae', name: 'UAE', slug: 'uae', isActive: true, sortOrder: 0 };
  const mapping = {
    isActive: true,
    isPublished: true,
    countryId: 'uae',
    country: uae,
  };

  beforeEach(() => {
    repository.findVisibleServiceBySlug.mockResolvedValue(service);
    repository.findOffer.mockResolvedValue({ hasMappings: true, mappings: [mapping] });
    repository.findPlaces.mockResolvedValue({ country: uae, originCountry: null, state: null, city: null });
    repository.findServiceSeo.mockResolvedValue([]);
    repository.findMatchingPrices.mockResolvedValue([]);
    repository.findActiveProcessingOptions.mockResolvedValue([]);
    repository.findMatchingProcessingTimes.mockResolvedValue([]);
    repository.findActiveFields.mockResolvedValue([
      { id: 'everyone', serviceId: null },
      { id: 'service', ...row('service', null, null), serviceId: 's' },
      { ...row('uae', 'uae', null), serviceId: 's' },
    ]);
    repository.findVisibleOffers.mockResolvedValue([]);
    repository.findActiveChoices.mockResolvedValue({
      countries: [uae, { id: 'peru', name: 'Peru' }],
      states: [],
      cities: [],
      visaCategories: [],
      translationOptions: [],
    });
    repository.findServiceContent.mockResolvedValue({
      heroes: [
        row('h1', 'uae', null, { title: 'For the UAE' }),
        row('h2', null, 'kerala', { title: 'From Kerala', summary: 'State summary' }),
      ],
      sections: [
        row('service text', null, null, { type: 'TEXT' }),
        row('uae text', 'uae', null, { type: 'LIST' }),
      ],
    });
    repository.findRecords.mockResolvedValue({ faqs: [], steps: [], documents: [] });
    repository.findReviews.mockResolvedValue([]);
    repository.findCategoryParents.mockResolvedValue([]);
  });
  const ids = (items) => items.map(({ id }) => id);
  const open = (query = '') => request(app).get(`/api/v1/legalization/services/degree${query}`);

  it('uses the closest level of each kind of content', async () => {
    const { body } = await open('?destination=uae');
    expect(body.service.hero).toMatchObject({
      title: 'For the UAE',
      summary: 'State summary',
      description: 'Service text',
    });
    expect(ids(body.service.sections)).toEqual(['uae text']);
    expect(ids(body.service.fields)).toEqual(['everyone', 'uae']);
    expect(ids(body.service.countries)).toEqual(['uae']);
    expect(body.service.meta.title).toBe('Degree for UAE | Globalwayz');
  });

  it('shows the standard sections until a page is published', async () => {
    const types = async () =>
      (await open('?destination=uae')).body.service.pageSections.map(({ type }) => type);
    expect(await types()).toEqual([
      'hero', 'overview', 'documents', 'eligibility', 'how-it-works', 'steps', 'timeline',
      'pricing', 'benefits', 'faqs', 'reviews', 'related', 'cta', 'contact',
    ]);
    pages.findPublished.mockResolvedValue([{ id: 'p' }]);
    pages.findPublishedDocument.mockResolvedValue({
      type: 'page',
      sections: [
        { id: 'a', type: 'contact' },
        { id: 'b', type: 'hero', isVisible: false },
        { id: 'c', type: 'faqs' },
      ],
    });
    expect(await types()).toEqual(['contact', 'faqs']);
  });

  it('adds the chosen services to a section, in their order and only while visible', async () => {
    const [first, second, hidden] = [1, 2, 3].map((n) => `${ID.slice(0, -1)}${n}`);
    pages.findPublished.mockResolvedValue([{ id: 'p' }]);
    pages.findPublishedDocument.mockResolvedValue({
      type: 'page',
      sections: [{ id: 'a', type: 'related', serviceIds: [second, hidden, first] }],
    });
    repository.findVisibleServices.mockResolvedValue([{ id: first }, { id: second }]);
    const { body } = await open();
    expect(ids(body.service.pageSections[0].services)).toEqual([second, first]);
  });

  it('links to services of the same category that are offered for the same places', async () => {
    const other = (id, extra) => ({
      id,
      slug: id,
      name: id,
      categoryId: 'c',
      hasMappings: false,
      mappings: [],
      ...extra,
    });
    repository.findVisibleServiceBySlug.mockResolvedValue({ ...service, categoryId: 'c' });
    repository.findVisibleOffers.mockResolvedValue([
      other('s'),
      other('child', { parentId: 's' }),
      other('elsewhere', { categoryId: 'd' }),
      other('not-there', { countries: [{ id: 'peru' }] }),
      other('everywhere'),
      other('mapped', { hasMappings: true, mappings: [mapping] }),
    ]);
    const { related } = (await open('?destination=uae')).body.service;
    expect(related.map(({ slug }) => slug)).toEqual(['everywhere', 'mapped/uae']);
  });

  it('uses the closest questions, steps and documents, each kind for itself', async () => {
    repository.findVisibleServiceBySlug.mockResolvedValue({ ...service, categoryId: 'sub' });
    repository.findCategoryParents.mockResolvedValue([
      { id: 'sub', parentId: 'top' },
      { id: 'top', parentId: null },
    ]);
    const own = { serviceId: 's' };
    repository.findRecords.mockResolvedValue({
      faqs: [
        row('general', null, null),
        row('for the UAE', 'uae', null),
        row('service', null, null, own),
        row('service, UAE', 'uae', null, own),
      ],
      steps: [
        row('general, UAE', 'uae', null),
        row('top', 'uae', null, { categoryId: 'top' }),
        row('sub', null, null, { categoryId: 'sub' }),
      ],
      documents: [row('general', null, null), row('for the UAE', 'uae', null)],
    });
    const { service: page } = (await open('?destination=uae')).body;
    expect(page.faqs).toEqual([{ id: 'service, UAE' }]);
    expect(ids(page.steps)).toEqual(['sub']);
    expect(ids(page.documents)).toEqual(['for the UAE']);
    expect(repository.findRecords.mock.calls[0]).toMatchObject([
      { serviceId: 's', categoryIds: ['sub', 'top'], choices: { countryId: 'uae' } },
      { withDrafts: false },
    ]);
  });

  it('shows reviews of the service, those of the same place first, or else general ones', async () => {
    const review = (id, extra) => ({
      id,
      customerName: 'Asha',
      rating: 5,
      text: 'Good',
      reviewDate: new Date('2026-05-04T00:00:00Z'),
      permissionNote: 'By email',
      applicationId: null,
      ...extra,
    });
    repository.findReviews.mockImplementation(async ({ serviceId }) =>
      serviceId
        ? [
            review('imported', { sourceName: 'Google', service: { name: 'Degree' } }),
            review('uae', { applicationId: 'a', countryId: 'uae', country: { name: 'UAE' } }),
          ]
        : [review('general')],
    );
    const { reviews } = (await open('?destination=uae')).body.service;
    expect(ids(reviews)).toEqual(['uae', 'imported']);
    expect(reviews[0]).toMatchObject({ isVerified: true, about: 'UAE', reviewDate: '2026-05-04' });
    expect(reviews[1]).toMatchObject({ isVerified: false, sourceName: 'Google', about: 'Degree' });
    expect(JSON.stringify(reviews)).not.toMatch(/permissionNote|applicationId/);

    repository.findReviews.mockImplementation(async ({ serviceId }) =>
      serviceId ? [] : [review('general')],
    );
    expect(ids((await open()).body.service.reviews)).toEqual(['general']);
  });

  it('tells a page that was taken offline from one that never was', async () => {
    repository.findVisibleServiceBySlug.mockResolvedValue(null);
    expect((await open()).body.code).toBe('NOT_FOUND');
    repository.isWithdrawnService.mockResolvedValue(true);
    const { status, body } = await open();
    expect([status, body.code]).toEqual([404, 'PAGE_UNAVAILABLE']);

    const place = () => request(app).get('/api/v1/legalization/places/countries/peru');
    expect((await place()).body.code).toBe('NOT_FOUND');
    repository.isKnownPlace.mockResolvedValue(true);
    expect((await place()).body.code).toBe('PAGE_UNAVAILABLE');
  });

  it('lists every page in the sitemap, except those hidden from search engines', async () => {
    const kerala = { id: 'kerala', slug: 'kerala', name: 'Kerala', isActive: true };
    const india = { id: 'india', slug: 'india', name: 'India', isActive: true };
    const fromKerala = {
      ...mapping,
      originCountryId: 'india',
      originCountry: india,
      stateId: 'kerala',
      state: kerala,
    };
    repository.findSitemap.mockResolvedValue({
      services: [
        { id: 's', slug: 'degree', hasMappings: true, mappings: [mapping, fromKerala] },
        { id: 'secret', slug: 'secret', hasMappings: false, mappings: [] },
      ],
      countries: [uae],
      states: [kerala],
      cities: [{ slug: 'kochi', state: kerala }],
      seo: [
        { serviceId: 'secret', isIndexed: false },
        { serviceId: 's', countryId: 'uae', originCountryId: 'india', isIndexed: false },
        { serviceId: 's', countryId: 'uae', originCountryId: 'india', stateId: 'kerala', isIndexed: true },
      ],
    });
    const { text, headers } = await request(app).get('/sitemap.xml');
    expect(headers['content-type']).toContain('xml');
    expect([...text.matchAll(/<loc>https?:\/\/[^/]+([^<]*)/g)].map(([, path]) => path)).toEqual([
      '/', '/legalization', '/apply', '/contact',
      '/legalization/degree', '/legalization/degree/uae', '/legalization/degree/uae/india/kerala',
      '/destinations/uae', '/issued-in/kerala', '/issued-in/kerala/kochi',
    ]);
    expect((await request(app).get('/robots.txt')).text).toContain('Disallow: /admin');
  });

  it('has pages only for published combinations of active places', async () => {
    expect((await open()).body.service.combinations).toMatchObject([{ path: 'uae' }]);
    expect((await open('?state=kerala')).status).toBe(404);

    repository.findOffer.mockResolvedValue({ hasMappings: true, mappings: [{ ...mapping, isPublished: false }] });
    expect((await open('?destination=uae')).status).toBe(404);
    expect((await open()).body.service.combinations).toEqual([]);

    repository.findOffer.mockResolvedValue({ hasMappings: false, mappings: [] });
    expect((await open('?destination=uae')).status).toBe(404);
  });
});
