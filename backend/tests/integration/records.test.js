import { mkdtempSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PNG } from '../helpers/wordFile.js';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/integrations/email/mailer.js', () => ({
  isEmailConfigured: true,
  sendEmail: vi.fn(),
}));
vi.mock('../../src/modules/legalization/legalization.repository.js');
vi.mock('../../src/modules/legalization/applications.repository.js');
vi.mock('../../src/modules/legalization/cases.repository.js');
vi.mock('../../src/modules/legalization/forms.repository.js');
vi.mock('../../src/modules/legalization/reviews.repository.js');

const storage = mkdtempSync(path.join(tmpdir(), 'globalwayz-records-'));
process.env.STORAGE_ROOT = storage;
afterAll(() => rm(storage, { recursive: true, force: true }));

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { sendEmail } = await import('../../src/integrations/email/mailer.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const cases = await import('../../src/modules/legalization/cases.repository.js');
const reviews = await import('../../src/modules/legalization/reviews.repository.js');

const API = '/api/v1/legalization';
const ADMIN = `${API}/admin`;
const ID = '0b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11';
const OTHER = '1b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11';
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });
const doc = (...texts) => ({
  type: 'doc',
  content: texts.map((text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })),
});

beforeEach(() => {
  vi.resetAllMocks();
  as('SUPER_ADMIN');
  repository.createItem.mockImplementation(async (resource, data) => data);
  repository.updateItem.mockImplementation(async (resource, id, data) => ({ id, ...data }));
  repository.updateItems.mockResolvedValue(1);
  repository.listItems.mockResolvedValue({ items: [], total: 0 });
  repository.findLastPosition.mockResolvedValue(4);
  repository.createRows.mockImplementation(async ([{ rows }]) => rows.length);
});

const add = (resource, body) => request(app).post(`${ADMIN}/${resource}`).send(body);
const whereOf = async (address) => {
  expect((await request(app).get(`${ADMIN}/${address}`)).status).toBe(200);
  return repository.listItems.mock.lastCall[1].where;
};

describe('questions, steps and documents', () => {
  it('cleans the answer and keeps it as text for the search', async () => {
    const link = {
      type: 'text',
      text: 'here',
      marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
    };
    const answerDocument = doc('First', 'Second');
    answerDocument.content[1].content.push(link);
    const { item } = (await add('faqs', { question: 'Q', answerDocument, categoryId: ID })).body;
    expect(item).toMatchObject({ categoryId: ID, serviceId: null, sortOrder: 5 });
    expect(item.answer).toMatch(/^First\s+Secondhere$/);
    expect(item.answerHtml).toContain('<p>First</p>');
    expect(item.answerHtml).not.toContain('javascript');

    const empty = await add('faqs', { question: 'Q', answerDocument: doc('') });
    expect(empty.body.details[0].field).toBe('body.answerDocument');
  });

  it('can be for everything, a category, a service or a place', async () => {
    const step = async (body) => (await add('steps', { title: 'Send', ...body })).body.item;
    expect(await step({})).toMatchObject({ serviceId: null, categoryId: null, countryId: null });
    expect(await step({ countryId: ID, stepNumber: '3' })).toMatchObject({
      countryId: ID,
      stepNumber: 3,
    });
    // A service already belongs to its category.
    expect(await step({ serviceId: ID, categoryId: OTHER })).toMatchObject({
      serviceId: ID,
      categoryId: null,
    });
  });

  it('knows which files a document can be', async () => {
    const send = (extra) => add('documents', { name: 'Passport', ...extra });
    const saved = await send({ acceptedFormats: ['PDF', 'JPG'], sampleFile: `${ID}.pdf` });
    expect(saved.body.item).toMatchObject({ acceptedFormats: ['PDF', 'JPG'], isRequired: true });
    expect((await send({ acceptedFormats: ['EXE'] })).status).toBe(422);
    expect((await send({ sampleFile: '../../.env' })).body.details[0].field).toBe('body.sampleFile');
  });

  it('filters by level, category and what is needed', async () => {
    expect(await whereOf('faqs?parentId=none&categoryId=none')).toMatchObject({
      serviceId: null,
      categoryId: null,
    });
    expect(await whereOf(`steps?categoryId=${ID}`)).toMatchObject({ categoryId: ID });
    expect(await whereOf('documents?need=OPTIONAL')).toMatchObject({ isRequired: false });
    expect(await whereOf('faqs?q=time')).toMatchObject({
      OR: [{ question: { contains: 'time' } }, { answer: { contains: 'time' } }],
    });
  });

  it('copies them to other services as drafts', async () => {
    const row = { id: 'old', question: 'Q', answer: 'A', answerHtml: '<p>A</p>', serviceId: ID };
    repository.findRows.mockResolvedValue([row]);
    const copy = (resource, body) => request(app).post(`${ADMIN}/${resource}/copy-items`).send(body);
    const response = await copy('faqs', { ids: [ID], serviceIds: [ID, OTHER, OTHER], countryId: OTHER });
    expect(response.body.count).toBe(2);
    const [[{ rows }]] = repository.createRows.mock.calls[0];
    expect(rows[1]).toMatchObject({
      id: undefined,
      serviceId: OTHER,
      countryId: OTHER,
      answerHtml: '<p>A</p>',
      isActive: false,
    });
    expect((await copy('reviews', { ids: [ID], serviceIds: [OTHER] })).status).toBe(404);
    as('STAFF');
    expect((await copy('faqs', { ids: [ID], serviceIds: [OTHER] })).status).toBe(403);
  });

  it('previews what a page would show, also with drafts', async () => {
    repository.findRecords.mockResolvedValue({
      faqs: [{ id: 'a' }, { id: 'b', countryId: ID }],
      steps: [],
      documents: [],
    });
    const preview = (query) => request(app).get(`${ADMIN}/faqs/preview`).query(query);
    const { body } = await preview({ countryId: ID, withDrafts: 'true' });
    expect(body.items).toEqual([{ id: 'b' }]);
    expect(repository.findRecords.mock.calls[0][1]).toEqual({ withDrafts: true });

    repository.findServiceById.mockResolvedValue(null);
    expect((await preview({ serviceId: ID })).status).toBe(404);
    expect((await request(app).get(`${ADMIN}/countries/preview`)).status).toBe(404);
    as('CUSTOMER');
    expect((await preview({})).status).toBe(403);
  });

  it('accepts a PDF or a picture as a sample, and nothing else', async () => {
    const send = (content) =>
      request(app).post(`${ADMIN}/samples`).attach('file', Buffer.from(content), 'sample.pdf');
    expect((await send('%PDF-1.7')).body.name).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect((await send(PNG)).body.name).toMatch(/\.png$/);
    expect((await send('<html>')).status).toBe(415);
    as('STAFF');
    expect((await send('%PDF-1.7')).status).toBe(403);
  });
});

describe('reviews in the dashboard', () => {
  const REVIEW = {
    customerName: 'Asha',
    rating: 5,
    text: 'Quick',
    reviewDate: '2026-01-31',
    sourceName: 'Google',
    permissionNote: 'By email on 1 February',
  };
  const approve = (status = 'APPROVED') =>
    request(app).patch(`${ADMIN}/reviews/${ID}/approval`).send({ status });

  it('needs the source of an imported review, and permission to show it', async () => {
    const problem = async (extra) =>
      (await add('reviews', { ...REVIEW, ...extra })).body.details?.[0].field;
    expect(await problem({ sourceName: '' })).toBe('body.sourceName');
    expect(await problem({ permissionNote: '' })).toBe('body.permissionNote');
    expect(await problem({ reviewDate: '2999-01-01' })).toBe('body.reviewDate');
    expect(await problem({ sourceUrl: 'javascript:alert(1)' })).toBe('body.sourceUrl');
    expect(await problem({})).toBeUndefined();
  });

  it('never lets a form approve a review or call it verified', async () => {
    const { item } = (
      await add('reviews', { ...REVIEW, applicationId: ID, status: 'APPROVED', isActive: true })
    ).body;
    for (const key of ['applicationId', 'status', 'isActive']) expect(item).not.toHaveProperty(key);
  });

  it('shows a review only while it is approved', async () => {
    repository.findItem.mockResolvedValue({ id: ID, ...REVIEW });
    expect((await approve()).body.item).toMatchObject({ status: 'APPROVED', isActive: true });
    expect((await approve('REJECTED')).body.item).toMatchObject({ isActive: false });

    repository.findItem.mockResolvedValue({ id: ID, ...REVIEW, permissionNote: null });
    expect((await approve()).body.details[0].field).toBe('body.permissionNote');
    expect((await approve('REJECTED')).status).toBe(200);

    const activate = request(app).patch(`${ADMIN}/reviews/${ID}/status`).send({ isActive: true });
    expect((await activate).status).toBe(404);
    as('STAFF');
    expect((await approve()).status).toBe(403);
  });

  it('approves several at once, but only complete ones', async () => {
    const bulk = (resource, action) =>
      request(app).post(`${ADMIN}/${resource}/bulk`).send({ ids: [ID], action });
    expect((await bulk('reviews', 'approve')).status).toBe(200);
    const [, where, data] = repository.updateItems.mock.calls[0];
    expect(where.OR).toEqual([
      { applicationId: { not: null } },
      { sourceName: { not: null }, permissionNote: { not: null } },
    ]);
    expect(data).toEqual({ status: 'APPROVED', isActive: true });
    expect((await bulk('reviews', 'activate')).status).toBe(404);
    expect((await bulk('faqs', 'approve')).status).toBe(404);
  });

  it('keeps what a customer wrote as it is', async () => {
    const written = {
      id: ID,
      applicationId: OTHER,
      customerName: 'Ravi',
      rating: 2,
      text: 'Slow',
      image: `${ID}.png`,
      reviewDate: new Date('2026-02-03T00:00:00Z'),
      status: 'PENDING',
    };
    repository.findItem.mockResolvedValue(written);
    const change = { ...REVIEW, sortOrder: 7, removesImage: true };
    await request(app).put(`${ADMIN}/reviews/${ID}`).send(change);
    expect(repository.updateItem.mock.calls[0][2]).toMatchObject({
      ...written,
      sortOrder: 7,
      image: null,
    });
  });

  it('filters by approval, source and rating', async () => {
    expect(await whereOf('reviews?status=pending&source=IMPORTED&rating=4')).toMatchObject({
      status: 'PENDING',
      archivedAt: null,
      applicationId: null,
      rating: 4,
    });
  });
});

describe('reviews by customers', () => {
  const TOKEN = 'a'.repeat(43);
  const application = {
    id: ID,
    customerName: 'Ravi Kumar',
    serviceId: ID,
    countryId: OTHER,
    originCountryId: null,
    stateId: null,
    service: { name: 'Degree' },
    country: { name: 'UAE' },
    review: null,
  };
  const DELIVERED = { id: ID, name: 'Delivered', stage: 'COMPLETED' };
  const FORM = { token: TOKEN, customerName: 'Ravi', rating: '4', text: 'Good', hasConsent: 'true' };
  const send = (fields = FORM) => request(app).post(`${API}/reviews`).field(fields);
  beforeEach(() => {
    as(null);
    reviews.findReviewedApplication.mockResolvedValue(application);
  });

  it('opens the link without giving away more than needed', async () => {
    const open = () => request(app).post(`${API}/reviews/open`).send({ token: TOKEN });
    const response = await open();
    expect(response.body).toEqual({
      success: true,
      customerName: 'Ravi Kumar',
      service: 'Degree',
      country: 'UAE',
      isSent: false,
    });
    expect(response.headers['cache-control']).toBe('no-store');
    // Only a hash of the secret is looked up.
    expect(reviews.findReviewedApplication.mock.calls[0][0]).not.toContain(TOKEN);
    reviews.findReviewedApplication.mockResolvedValue(null);
    expect((await open()).body.code).toBe('LINK_ENDED');
  });

  it('is saved for approval, about what the customer ordered', async () => {
    expect((await send().attach('image', Buffer.from(PNG), 'me.png')).status).toBe(201);
    const [data] = reviews.createReview.mock.calls[0];
    expect(data).toMatchObject({ applicationId: ID, serviceId: ID, countryId: OTHER, rating: 4 });
    expect(data).not.toHaveProperty('status');
    expect(data.image).toMatch(/\.png$/);
    expect(await readdir(storage, { recursive: true })).toContainEqual(
      expect.stringContaining(data.image),
    );
  });

  it('is accepted once, and only with consent and a working link', async () => {
    expect((await send({ ...FORM, hasConsent: 'false' })).status).toBe(422);
    expect((await send({ ...FORM, rating: '6' })).status).toBe(422);
    reviews.createReview.mockRejectedValue(Object.assign(new Error('db'), { code: 'P2002' }));
    expect((await send()).body.code).toBe('ALREADY_SENT');
    reviews.findReviewedApplication.mockResolvedValue({ ...application, review: { id: 'r' } });
    expect((await send()).status).toBe(409);
    reviews.findReviewedApplication.mockResolvedValue(null);
    expect((await send()).status).toBe(404);
  });

  it('can only be asked of the customer of a completed application', async () => {
    as('SUPER_ADMIN');
    const make = () => request(app).post(`${ADMIN}/applications/${ID}/review-link`);
    const saved = { id: ID, email: 'ravi@example.com', charges: [], answers: [], events: [] };
    applications.findApplication.mockResolvedValue({ ...saved, status: { stage: 'COMPLETED' } });
    const { body } = await make();
    expect(body.token).toMatch(/^[\w-]{43}$/);
    const [id, hash] = reviews.saveReviewToken.mock.calls[0];
    expect([id, hash.length]).toEqual([ID, 64]);
    expect(hash).not.toBe(body.token);

    applications.findApplication.mockResolvedValue({ ...saved, status: { stage: 'NEW' } });
    expect((await make()).body.code).toBe('NOT_COMPLETED');
    // It is not assigned to this person.
    as('STAFF');
    expect((await make()).status).toBe(404);
  });

  it('is asked for by email once an application is completed, when that is on', async () => {
    as('SUPER_ADMIN');
    const saved = { id: ID, email: 'ravi@example.com', service: { name: 'Degree' }, answers: [], events: [] };
    applications.findApplication
      .mockResolvedValueOnce({ ...saved, status: { id: OTHER, stage: 'WORKING' } })
      .mockResolvedValue({ ...saved, status: DELIVERED });
    cases.findStatus.mockResolvedValue({ ...DELIVERED, isActive: true, isForApplications: true });
    repository.findActiveNotification.mockImplementation(
      async (event) =>
        event === 'REVIEW_REQUEST' && { subject: 'How was it?', body: '{{reviewLink}}' },
    );
    const complete = () =>
      request(app).post(`${ADMIN}/applications/${ID}/status`).send({ statusId: ID });
    expect((await complete()).status).toBe(200);
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(sendEmail.mock.calls[0])).toMatch(/\/review#[\w-]{43}/);
    await complete(); // It was completed already.
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
