import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/legalization/legalization.repository.js');
vi.mock('../../src/modules/legalization/applications.repository.js');

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { isOffered, pickPrice } = await import('../../src/modules/legalization/legalization.pricing.js');
const { fillTemplate } = await import('../../src/modules/legalization/legalization.notifications.js');
const { checkAnswers } = await import('../../src/modules/legalization/applications.validation.js');
const { applyPageMeta } = await import('../../src/middlewares/serveFrontend.js');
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
  repository.createItem.mockImplementation(async (resource, data) => data);
  repository.findItem.mockResolvedValue({ id: ID, archivedAt: new Date() });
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
    ['STAFF', 403],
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

  it('gives prices with the same choices the same key', async () => {
    const { body } = await request(app)
      .post(`${ADMIN}/prices`)
      .send({ serviceId: ID, stateId: '', countryId: ID, serviceFee: '10', governmentFee: '' });
    expect(body.item).toMatchObject({ scopeKey: `${ID}:-`, governmentFee: '0' });
  });

  it.each([
    ['prices', { serviceId: ID, serviceFee: '-1' }, 'body.serviceFee'],
    [
      'processing-times',
      { serviceId: ID, name: 'Express', daysMin: '5', daysMax: '2' },
      'body.daysMax',
    ],
    ['processing-times', { serviceId: ID, name: 'Express', daysMin: '', daysMax: 2 }, 'body.daysMin'],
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

it('fills in email templates', () => {
  expect(fillTemplate('Hi {{ name }}{{phone}}{{constructor}}', { name: 'Asha', phone: null })).toBe(
    'Hi Asha',
  );
});

describe('prices', () => {
  it('offers a service everywhere until it is limited', () => {
    const anywhere = { countryIds: [], stateIds: [], cityIds: [] };
    const mapping = { countryId: 'c', stateId: null, visaCategoryId: 'v' };
    expect(isOffered(anywhere, [], { countryId: 'x' })).toBe(true);
    expect(isOffered({ ...anywhere, countryIds: ['c'] }, [], { countryId: 'x' })).toBe(false);
    expect(isOffered({ ...anywhere, cityIds: ['y'] }, [], { cityId: 'z' })).toBe(false);
    expect(isOffered({ ...anywhere, stateIds: ['s'] }, [], {})).toBe(true);

    expect(isOffered(anywhere, [mapping], { countryId: 'x' })).toBe(true);
    expect(isOffered(anywhere, [mapping], { countryId: 'c' })).toBe(true);
    expect(isOffered(anywhere, [mapping], { countryId: 'c', visaCategoryId: 'w' })).toBe(false);
  });

  it('uses the most specific price', () => {
    const general = { countryId: null, stateId: null };
    const state = { countryId: null, stateId: 's' };
    const country = { countryId: 'c', stateId: null };
    const both = { countryId: 'c', stateId: 's' };

    expect(pickPrice([])).toBeNull();
    expect(pickPrice([general])).toBe(general);
    expect(pickPrice([general, state, country])).toBe(country);
    expect(pickPrice([country, both, general])).toBe(both);
  });

  it('hides services that are not published', async () => {
    repository.findVisibleServiceBySlug.mockResolvedValue(null);
    const response = await request(app).get('/api/v1/legalization/services/hidden/quote');
    expect(response.status).toBe(404);
  });
});
