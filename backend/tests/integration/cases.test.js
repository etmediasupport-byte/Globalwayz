import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PNG } from '../helpers/wordFile.js';

const storage = mkdtempSync(path.join(tmpdir(), 'globalwayz-cases-'));
process.env.STORAGE_ROOT = storage;
process.env.JWT_ACCESS_SECRET = 'test-secret-that-is-at-least-32-characters';
afterAll(() => rm(storage, { recursive: true, force: true }));

vi.mock('../../src/modules/auth/auth.repository.js');
vi.mock('../../src/integrations/email/mailer.js', () => ({
  isEmailConfigured: true,
  sendEmail: vi.fn(),
}));
vi.mock('../../src/modules/legalization/legalization.repository.js');
vi.mock('../../src/modules/legalization/applications.repository.js');
vi.mock('../../src/modules/legalization/cases.repository.js');
vi.mock('../../src/modules/legalization/forms.repository.js');

const { createApp } = await import('../../src/app.js');
const { startSession } = await import('../../src/modules/auth/auth.service.js');
const { sendEmail } = await import('../../src/integrations/email/mailer.js');
const auth = await import('../../src/modules/auth/auth.repository.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const cases = await import('../../src/modules/legalization/cases.repository.js');
const forms = await import('../../src/modules/legalization/forms.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');
const { toCell } = await import('../../src/modules/legalization/cases.list.js');

const API = '/api/v1/legalization';
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [ID, OTHER, REQUEST, UAE, USER, AWAITED, RECEIVED, SUBMITTED] = [1, 2, 3, 4, 5, 6, 7, 8].map(guid);
const status = (id, key, stage) => ({
  id, key, stage, name: key, description: null, isActive: true, isForApplications: true,
  isForEnquiries: false,
});
const STATUSES = {
  APPLICATION_SUBMITTED: status(SUBMITTED, 'APPLICATION_SUBMITTED', 'NEW'),
  DOCUMENTS_AWAITED: status(AWAITED, 'DOCUMENTS_AWAITED', 'WAITING'),
  DOCUMENTS_RECEIVED: status(RECEIVED, 'DOCUMENTS_RECEIVED', 'WORKING'),
};
const event = (type, extra) => ({
  id: guid(90), type, actor: 'STAFF', statusName: null, note: null, details: null, isShared: true,
  createdAt: new Date('2026-12-30T10:00:00Z'), createdBy: { email: 'staff@example.com' }, ...extra,
});
const QUOTE = {
  isOffered: true, currency: 'INR', subtotal: '1000.00', total: '1000.00', discounts: [], taxes: [],
  lines: [{ name: 'Service fee', amount: '1000.00', per: 'APPLICATION', quantity: 1, isTaxable: true }],
  processingOptions: [], processingOptionId: null,
};
const APPLICATION = {
  id: ID, number: 42, customerName: 'Asha', email: 'Asha@example.com', phone: '+919876543210',
  service: { name: 'Degree' }, country: { name: 'UAE' }, status: STATUSES.APPLICATION_SUBMITTED,
  assignedTo: { id: USER, email: 'staff@example.com' }, answers: [], documentCount: 2, quote: QUOTE,
  total: '1000.00', currency: 'INR', archivedAt: null, hasCustomerNews: false, files: [],
  requests: [{ id: REQUEST, name: 'Passport', note: null, status: 'OPEN', problem: null, files: [] }],
  events: [
    event('NOTE', { note: 'Internal remark', isShared: false }),
    event('MESSAGE', { note: 'Hello Asha' }),
  ],
  createdAt: new Date('2026-12-30T10:00:00Z'), updatedAt: new Date('2026-12-30T10:00:00Z'),
  pricingSnapshot: { rule: { name: 'Secret rule' } },
};

const app = createApp();
let cookie;
async function as(role, extra) {
  const user = { id: USER, email: 'someone@example.com', role, isActive: true, sessionVersion: 0, ...extra };
  auth.findUserById.mockResolvedValue(role ? user : null);
  cookie = role ? `gw_session=${(await startSession(user)).token}` : '';
}
const send = (method, url, body) => request(app)[method](API + url).set('Cookie', cookie).send(body);
const change = () => cases.updateCase.mock.calls.at(-1)[2];

beforeEach(async () => {
  vi.resetAllMocks();
  applications.findApplication.mockResolvedValue(APPLICATION);
  applications.listApplications.mockResolvedValue({ items: [APPLICATION], total: 1 });
  applications.listEnquiries.mockResolvedValue({ items: [], total: 0 });
  cases.findStatusByKey.mockImplementation(async (key) => STATUSES[key]);
  cases.findStatus.mockImplementation(async (id) => Object.values(STATUSES).find((item) => item.id === id));
  forms.findUnusedFiles.mockResolvedValue([]);
  forms.countFiles.mockResolvedValue(0);
  forms.createFile.mockImplementation(async ({ name }) => ({ id: guid(70), name, size: 1 }));
  await as('SUPER_ADMIN');
});

describe('who sees which applications', () => {
  it('shows staff only what is assigned to them', async () => {
    await as('STAFF');
    await send('get', '/admin/applications?q=asha');
    expect(applications.listApplications.mock.calls[0][0].where.AND).toContainEqual({ assignedToId: USER });

    cases.isAssignedTo.mockResolvedValue(false);
    for (const [method, url] of [
      ['get', ''], ['put', ''], ['post', '/notes'], ['post', '/status'], ['put', '/quote'],
      ['get', `/files/${OTHER}`], ['get', '/form'], ['post', '/requests'], ['patch', '/archive'],
    ]) {
      expect([method, url, (await send(method, `/admin/applications/${ID}${url}`, {})).status]).toEqual([method, url, 404]);
    }
    cases.isAssignedTo.mockResolvedValue(true);
    expect((await send('get', `/admin/applications/${ID}`)).status).toBe(200);
  });

  it('keeps export, assignment and the audit trail from staff', async () => {
    await as('STAFF');
    cases.isAssignedTo.mockResolvedValue(true);
    expect((await send('get', '/admin/applications/export')).status).toBe(403);
    expect((await send('get', '/admin/audit')).status).toBe(403);
    expect((await send('put', `/admin/applications/${ID}/assignee`, { userId: USER })).status).toBe(403);
  });

  it('assigns what staff add themselves to them, and checks the enquiry they start from', async () => {
    await as('STAFF');
    cases.isAssignedTo.mockResolvedValue(false);
    const values = { customerName: 'A', email: 'a@example.com', serviceId: ID, documentCount: 1, enquiryId: OTHER };
    expect((await send('post', '/admin/applications', values)).status).toBe(404);
    expect(cases.isAssignedTo).toHaveBeenCalledWith('enquiry', OTHER, USER);
  });
});

describe('lists', () => {
  it('finds every word, by place, status, person and day in India', async () => {
    const query = `q=asha%20GWL-000042&status=${AWAITED}&countryId=${UAE}&assignedTo=none&news=yes&from=2026-12-01&to=2026-12-02`;
    await send('get', `/admin/applications?${query}`);
    const { where } = applications.listApplications.mock.calls[0][0];
    expect(where).toMatchObject({
      archivedAt: null, statusId: AWAITED, countryId: UAE, assignedToId: null, hasCustomerNews: true,
      createdAt: { gte: new Date('2026-11-30T18:30:00Z'), lt: new Date('2026-12-02T18:30:00Z') },
    });
    expect(where.AND).toHaveLength(2);
    expect(where.AND[1].OR).toContainEqual({ number: 42 });
  });

  it('exports a file that a spreadsheet does not run, and keeps who did it', async () => {
    const row = { ...APPLICATION, customerName: '=HYPERLINK("http://evil")' };
    applications.listApplications.mockResolvedValue({ items: [row], total: 1 });
    const response = await send('get', '/admin/applications/export?q=asha');
    expect(response.headers['content-type']).toMatch('text/csv');
    expect(response.text).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(response.text).toContain('"GWL-000042"');
    expect(cases.addEvent.mock.calls[0][0]).toMatchObject({
      type: 'EXPORTED', createdById: USER, details: { kind: 'application', count: 1 },
    });
  });

  it.each(['+1', '-1', '@a', ' =1', '\t=1'])('makes %j harmless', (text) => {
    expect(toCell(text)).toBe(`"'${text}"`);
  });
});

describe('what staff do', () => {
  it('changes the status with a history', async () => {
    const response = await send('post', `/admin/applications/${ID}/status`, { statusId: AWAITED, note: 'Send it' });
    expect(response.status).toBe(200);
    expect(change()).toEqual({
      data: { statusId: AWAITED, hasCustomerNews: false },
      events: [{
        type: 'STATUS', statusId: AWAITED, statusName: 'DOCUMENTS_AWAITED', isShared: true, note: 'Send it',
        actor: 'STAFF', createdById: USER,
      }],
    });
    cases.findStatus.mockResolvedValue({ ...STATUSES.DOCUMENTS_RECEIVED, isForApplications: false });
    expect((await send('post', `/admin/applications/${ID}/status`, { statusId: RECEIVED })).status).toBe(422);
    // The same status again would only repeat itself in the history.
    expect((await send('post', `/admin/applications/${ID}/status`, { statusId: SUBMITTED })).status).toBe(422);
  });

  it('never shares a note and never emails it', async () => {
    await send('post', `/admin/applications/${ID}/notes`, { text: 'Careful' });
    expect(change().events[0]).not.toHaveProperty('isShared');
    expect(repository.findActiveNotification).not.toHaveBeenCalled();
  });

  it('emails a message to the customer', async () => {
    repository.findActiveNotification.mockResolvedValue({ subject: '{{reference}}', body: '{{message}} {{trackingLink}}' });
    await send('post', `/admin/applications/${ID}/messages`, { text: 'Please call' });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    expect(sendEmail.mock.calls[0][0]).toMatchObject({ to: APPLICATION.email, subject: 'GWL-000042' });
    expect(sendEmail.mock.calls[0][0].text).toMatch(/^Please call http.*\/track$/);
  });

  it('assigns only people who can do the work', async () => {
    cases.findAssignee.mockResolvedValue(null);
    expect((await send('put', `/admin/applications/${ID}/assignee`, { userId: OTHER })).status).toBe(422);
    cases.findAssignee.mockResolvedValue({ id: OTHER, email: 'new@example.com' });
    await send('put', `/admin/applications/${ID}/assignee`, { userId: OTHER });
    expect(change()).toMatchObject({
      data: { assignedToId: OTHER },
      events: [{ type: 'ASSIGNED', details: { from: 'staff@example.com', to: 'new@example.com' } }],
    });
  });

  it('works out a revised price itself and needs a reason', async () => {
    const quote = {
      currency: 'inr', total: '1', reason: 'Two more pages',
      lines: [{ name: 'Service fee', amount: '1000', isTaxable: true }, { name: 'Courier', amount: '200.50' }],
      discounts: [{ name: 'Welcome', amount: '100' }], taxes: [{ name: 'GST', rate: '18' }],
    };
    const url = `/admin/applications/${ID}/quote`;
    expect((await send('put', url, { ...quote, reason: '' })).status).toBe(422);
    expect((await send('put', url, { ...quote, lines: [] })).status).toBe(422);
    expect((await send('put', url, quote)).status).toBe(200);
    const { data, events } = change();
    // The discount is shared by both charges, and only one of them is taxed.
    expect(data).toMatchObject({ total: '1265.51', currency: 'INR', quote: { isRevised: true, subtotal: '1200.50' } });
    expect(events[0]).toMatchObject({
      type: 'QUOTE_REVISED', note: 'Two more pages', details: { before: { total: '1000.00' }, after: { total: '1265.51' } },
    });
  });

  it('asks for documents and waits for them', async () => {
    const items = [{ name: 'Passport', note: 'Both sides' }, { name: 'Photo' }];
    expect((await send('post', `/admin/applications/${ID}/requests`, { items })).status).toBe(201);
    const [id, saved, { data, events }] = cases.createRequests.mock.calls[0];
    expect([id, saved.length, data.statusId]).toEqual([ID, 2, AWAITED]);
    expect(events.map(({ type }) => type)).toEqual(['DOCUMENTS_REQUESTED', 'STATUS']);
  });

  it('needs a problem to ask for a document again', async () => {
    const url = `/admin/applications/${ID}/requests/${REQUEST}`;
    expect((await send('patch', url, { status: 'OPEN' })).status).toBe(422);
    expect((await send('patch', url, { status: 'OPEN', problem: 'Blurred' })).status).toBe(200);
    expect(cases.updateRequest.mock.calls[0].slice(2, 4)).toEqual([['SENT', 'ACCEPTED'], { status: 'OPEN', problem: 'Blurred' }]);
  });
});

describe('codes by email', () => {
  const EMAIL = 'asha@example.com';
  const codeIn = () => sendEmail.mock.calls.at(-1)[0].text.match(/\d{6}/)[0];
  const post = (url, body) => request(app).post(`/api/v1/auth/${url}`).send(body);
  let saved;
  beforeEach(() => {
    auth.countCodes.mockResolvedValue(0);
    auth.saveCode.mockImplementation(async (data) => { saved = { id: 'c', ...data }; });
    auth.findLastCode.mockImplementation(async () => saved);
    auth.countAttempt.mockResolvedValue(true);
    auth.endCode.mockResolvedValue(true);
  });

  it('open the tracking page for that address only', async () => {
    expect((await post('codes', { email: EMAIL })).status).toBe(202);
    const code = codeIn();
    expect(JSON.stringify(saved)).not.toContain(code);
    const wrong = code === '000000' ? '000001' : '000000';
    expect((await post('tracking', { email: EMAIL, code: wrong })).status).toBe(422);
    expect((await post('tracking', { email: 'other@example.com', code })).status).toBe(422);

    const response = await post('tracking', { email: ' ASHA@example.com', code });
    expect(response.status).toBe(200);
    [cookie] = response.headers['set-cookie'][0].split(';');
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    auth.findUserById.mockResolvedValue(null);
    const list = await send('get', '/tracking');
    expect(list.body.items[0]).toMatchObject({ reference: 'GWL-000042', kind: 'application' });
    expect(applications.listApplications.mock.calls[0][0].where).toEqual({ email: { in: [EMAIL] }, archivedAt: null });
    // It is not a sign-in.
    expect((await request(app).get('/api/v1/auth/session').set('Cookie', cookie)).body.user).toBeNull();
    expect((await send('get', '/admin/applications')).status).toBe(401);
    const asSession = cookie.replace('gw_tracking', 'gw_session');
    expect((await request(app).get('/api/v1/auth/session').set('Cookie', asSession)).body.user).toBeNull();
  });

  it('cannot be guessed, used twice or asked for without end', async () => {
    await post('codes', { email: EMAIL });
    auth.countAttempt.mockResolvedValue(false);
    expect((await post('tracking', { email: EMAIL, code: codeIn() })).status).toBe(422);
    auth.countAttempt.mockResolvedValue(true);
    auth.endCode.mockResolvedValue(false);
    expect((await post('tracking', { email: EMAIL, code: codeIn() })).status).toBe(422);
    auth.countCodes.mockResolvedValue(5);
    expect((await post('codes', { email: EMAIL })).status).toBe(429);
  });

  it('make a customer account, but never touch an account of the team', async () => {
    await post('codes', { email: EMAIL });
    const values = { email: EMAIL, code: codeIn(), password: 'a long password' };
    expect((await post('register', { ...values, password: 'short' })).status).toBe(422);
    auth.findUserByEmail.mockResolvedValue({ role: 'SUPER_ADMIN', isActive: true });
    expect((await post('register', values)).status).toBe(409);
    expect(auth.saveCustomer).not.toHaveBeenCalled();
    auth.findUserByEmail.mockResolvedValue(null);
    auth.saveCustomer.mockImplementation(async ({ email }) => ({ id: USER, email, role: 'CUSTOMER', sessionVersion: 0 }));
    const response = await post('register', values);
    expect(response.body.user).toEqual({ id: USER, email: EMAIL, role: 'CUSTOMER' });
    expect(auth.saveCustomer.mock.calls[0][0].passwordHash).toMatch(/^\$2/);
  });
});

describe('tracking by customers', () => {
  const URL = `/tracking/application/${ID}`;
  const asCustomer = (email = 'asha@example.com') => as('CUSTOMER', { email, emailVerifiedAt: new Date() });

  it('shows nothing without a proven address', async () => {
    const all = async () => [
      (await send('get', '/tracking')).body.items.length,
      (await send('get', URL)).status,
      (await send('post', `${URL}/messages`, { text: 'Hi' })).status,
      (await send('post', `/tracking/enquiry/${ID}/link`)).status,
    ];
    await as(null);
    expect(await all()).toEqual([0, 404, 404, 404]);
    await as('CUSTOMER', { email: 'asha@example.com', emailVerifiedAt: null });
    expect(await all()).toEqual([0, 404, 404, 404]);
    await as('SUPER_ADMIN', { email: 'asha@example.com', emailVerifiedAt: new Date() });
    expect(await all()).toEqual([0, 404, 404, 404]);
    await asCustomer('mallory@example.com');
    expect((await send('get', URL)).status).toBe(404);
    // A reference is not an id.
    expect((await send('get', '/tracking/application/GWL-000042')).status).toBe(422);
  });

  it('leaves out what is internal', async () => {
    await asCustomer();
    const { status: code, body, headers } = await send('get', URL);
    expect(code).toBe(200);
    expect(headers['cache-control']).toBe('no-store');
    const text = JSON.stringify(body);
    for (const secret of ['Internal remark', 'staff@example.com', 'Secret rule', 'assignedTo', 'pricingSnapshot']) {
      expect(text).not.toContain(secret);
    }
    expect(body.item).toMatchObject({ customer: 'Asha', quote: { total: '1000.00' }, events: [{ note: 'Hello Asha', isByYou: false }] });
  });

  it('takes a document, after which the application goes on', async () => {
    await asCustomer();
    applications.findApplication.mockResolvedValue({ ...APPLICATION, status: STATUSES.DOCUMENTS_AWAITED });
    const upload = (file) =>
      request(app).post(`${API}${URL}/requests/${REQUEST}/files`).set('Cookie', cookie).attach('file', file, 'pass.png');
    expect((await upload(Buffer.from('MZ not a picture'))).status).toBe(415);
    expect((await upload(Buffer.from(PNG))).status).toBe(200);
    expect(forms.createFile.mock.calls[0][0]).toMatchObject({ applicationId: ID, requestId: REQUEST, isAttached: true, fieldId: null });
    const [, , , data, { data: changed, events }] = cases.updateRequest.mock.calls[0];
    expect(data.status).toBe('SENT');
    expect(changed).toEqual({ hasCustomerNews: true, statusId: RECEIVED });
    expect(events.map(({ actor }) => actor)).toEqual(['CUSTOMER', 'SYSTEM']);
  });

  it('refuses documents that are not needed any more', async () => {
    await asCustomer();
    const [asked] = APPLICATION.requests;
    applications.findApplication.mockResolvedValue({ ...APPLICATION, requests: [{ ...asked, status: 'ACCEPTED' }] });
    const response = await request(app).post(`${API}${URL}/requests/${REQUEST}/files`).set('Cookie', cookie).attach('file', Buffer.from(PNG), 'a.png');
    expect(response.body.code).toBe('REQUEST_CLOSED');
    expect(forms.createFile).not.toHaveBeenCalled();
  });

  it('tells the team once about news', async () => {
    await asCustomer();
    repository.findActiveNotification.mockResolvedValue({ recipient: 'team@example.com', subject: 's', body: '{{news}}' });
    await send('post', `${URL}/messages`, { text: 'Any news?' });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    expect(sendEmail.mock.calls[0][0]).toMatchObject({ to: 'team@example.com', text: 'Any news?' });
    applications.findApplication.mockResolvedValue({ ...APPLICATION, hasCustomerNews: true });
    await send('post', `${URL}/messages`, { text: 'Hello?' });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
