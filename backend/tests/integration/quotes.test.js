import { createHash } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/legalization/legalization.repository.js');
// No form templates, so the questions of the service are used.
vi.mock('../../src/modules/legalization/forms.repository.js', () => ({
  findAssignedForms: async () => [],
}));
vi.mock('../../src/modules/legalization/applications.repository.js');

const { createApp } = await import('../../src/app.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');

const URL = '/api/v1/legalization/quotes';
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [SERVICE, UAE, INDIA, KERALA, NORMAL, UNIVERSITY, NOTES, PASSPORT] = [1, 2, 3, 4, 5, 6, 7, 8].map(guid);
const TOKEN = 'a'.repeat(43);
const hash = (token) => createHash('sha256').update(token).digest('hex');
const app = createApp();

const field = (id, type, extra) => ({
  id, type, label: id, serviceId: null, isRequired: false, isInCalculator: false, helpText: null,
  optionList: null, ...extra,
});
const RULE = {
  id: 'general', name: 'Secret name', serviceId: SERVICE, countryId: null, originCountryId: null,
  stateId: null, processingOptionId: null, mode: 'FIXED', currency: 'INR', quantityMin: 1,
  quantityMax: 5, startsOn: null, endsOn: null, discounts: [], taxes: [], isPublished: true,
  isActive: true, createdAt: new Date('2026-01-01'),
  charges: [{ type: 'SERVICE', name: '', amount: '1000.00', per: 'APPLICATION', isTaxable: false }],
};
const OFFER = {
  isActive: true, isPublished: true, category: { isActive: true }, hasMappings: false, mappings: [],
};
const DETAILS = {
  name: 'Asha', email: 'Asha@Example.com', phone: '+91 098765 43210', service: 'degree',
  countryId: UAE, stateId: KERALA, answers: { [UNIVERSITY]: 'Kerala University' },
};
const SAVED = {
  id: guid(9), reference: 'GWQ-ABCD-2345', name: 'Asha', email: 'asha@example.com',
  phone: '+919876543210', serviceId: SERVICE, service: { name: 'Degree', slug: 'degree' },
  countryId: UAE, country: { name: 'UAE' }, originCountryId: INDIA, originCountry: { name: 'India' },
  stateId: KERALA, state: { name: 'Kerala' }, cityId: null, visaCategoryId: null,
  processingOptionId: NORMAL, processingOption: { name: 'Normal' }, translationOptionId: null,
  translationPages: 0, documentCount: 1, total: '800.00', currency: 'INR',
  quote: { total: '800.00', currency: 'INR' }, pricingSnapshot: { rule: {} },
  answers: [{ fieldId: UNIVERSITY, type: 'TEXT', label: 'University', value: 'Kerala University' }],
  tokenHash: 'private', application: null,
};

const calculate = (extra) => request(app).post(URL).send({ ...DETAILS, ...extra });
const open = (token = TOKEN) => request(app).post(`${URL}/open`).send({ token });
const apply = (extra) =>
  request(app).post(`${URL}/apply`).send({
    token: TOKEN, customerName: 'Asha', email: 'asha@example.com', phone: '+919876543210', ...extra,
  });
const problems = ({ body }) => body.details.map((item) => item.field.replace('body.', ''));

beforeEach(() => {
  vi.resetAllMocks();
  repository.findVisibleServiceBySlug.mockResolvedValue({ id: SERVICE, slug: 'degree' });
  repository.findOffer.mockResolvedValue(OFFER);
  repository.findActiveChoices.mockResolvedValue({
    countries: [{ id: UAE, name: 'UAE' }, { id: INDIA, name: 'India' }],
    states: [{ id: KERALA, name: 'Kerala', countryId: INDIA }],
    cities: [], visaCategories: [], translationOptions: [],
  });
  repository.findState.mockResolvedValue({ id: KERALA, countryId: INDIA });
  repository.findMatchingPrices.mockResolvedValue([RULE]);
  repository.findActiveProcessingOptions.mockResolvedValue([
    { id: NORMAL, name: 'Normal', description: null, daysMin: 5, daysMax: 7, extraFee: '0',
      extraFeePer: 'APPLICATION', currency: 'INR', isForAllServices: true },
  ]);
  repository.findMatchingProcessingTimes.mockResolvedValue([]);
  repository.findActiveFields.mockResolvedValue([
    field(UNIVERSITY, 'TEXT', { isRequired: true, isInCalculator: true }),
    field(NOTES, 'TEXTAREA', { isRequired: true }),
    field(PASSPORT, 'FILE', { isRequired: true }),
  ]);
  applications.createEnquiry.mockImplementation(async (data) => ({
    ...data, service: { name: 'Degree', slug: 'degree' },
  }));
  applications.createApplication.mockImplementation(async (data) => ({
    ...data, number: 42, status: 'PENDING', service: { name: 'Degree' },
  }));
});

describe('calculating a quote', () => {
  it('saves its own price with a reference and only the hash of the token', async () => {
    const { status, body, headers } = await calculate({
      total: '1.00', quote: { total: '1.00' }, reference: 'MINE', documentCount: 2,
    });
    expect(status).toBe(201);
    expect(headers['cache-control']).toBe('no-store');
    expect(body.reference).toMatch(/^GWQ-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(body.token).toMatch(/^[\w-]{43}$/);
    expect(body.quote).toMatchObject({ total: '1000.00', processingOptions: [{ daysMin: 5 }] });
    expect(JSON.stringify(body)).not.toMatch(/Secret name|example\.com|98765/);
    const [saved] = applications.createEnquiry.mock.calls[0];
    expect(saved).toMatchObject({
      kind: 'QUOTE', reference: body.reference, tokenHash: hash(body.token), documentCount: 2,
      email: 'asha@example.com', phone: '+919876543210', originCountryId: INDIA, total: '1000.00',
      processingOptionId: NORMAL, pricingSnapshot: { rule: { id: 'general' } },
      answers: [{ fieldId: UNIVERSITY, value: 'Kerala University' }],
    });
    expect(JSON.stringify(saved)).not.toContain(body.token);
  });

  it('saves a request for a custom price', async () => {
    const { body } = await calculate({ documentCount: 9 });
    expect(body.quote).toMatchObject({ mode: 'CUSTOM_QUOTE', total: null });
    expect(applications.createEnquiry.mock.calls[0][0]).toMatchObject({
      total: null, currency: null, pricingSnapshot: { problem: 'No pricing rule applies' },
    });
  });

  it.each([
    [{ name: '', email: 'x', phone: '', service: '' }, ['name', 'email', 'phone', 'service']],
    [{ phone: '9876543210' }, ['phone']],
    [{ phone: '+91 12345' }, ['phone']],
    [{ countryId: '', stateId: '' }, ['countryId', 'originCountryId']],
    [{ stateId: '', originCountryId: INDIA }, ['stateId']],
    [{ answers: {} }, [`answers.${UNIVERSITY}`]],
    [{ processingOptionId: UAE }, ['processingOptionId']],
    [{ documentCount: 5000 }, ['documentCount']],
  ])('refuses %o', async (extra, fields) => {
    const response = await calculate(extra);
    expect(response.status).toBe(422);
    expect(problems(response)).toEqual(fields);
    expect(applications.createEnquiry).not.toHaveBeenCalled();
  });

  it('refuses places where the service is not offered, and drops spam', async () => {
    repository.findOffer.mockResolvedValue({ ...OFFER, countries: [{ id: INDIA }] });
    expect(problems(await calculate())).toEqual(['serviceId']);
    expect((await calculate({ website: 'spam' })).body).toEqual({ success: true });
    expect(applications.createEnquiry).not.toHaveBeenCalled();
  });

  it('changes the earlier quote, or makes a new one when staff work with that already', async () => {
    applications.findQuote.mockResolvedValue(SAVED);
    applications.updateNewQuote.mockResolvedValueOnce(SAVED).mockResolvedValueOnce(null);
    const again = await calculate({ token: TOKEN });
    expect(applications.findQuote).toHaveBeenCalledWith(hash(TOKEN));
    expect(again.body).toMatchObject({ reference: SAVED.reference, token: TOKEN });
    expect(applications.createEnquiry).not.toHaveBeenCalled();

    const other = await calculate({ token: TOKEN });
    expect(other.body.token).not.toBe(TOKEN);
    expect(applications.createEnquiry).toHaveBeenCalledTimes(1);
  });

  it('tries another reference when one is taken', async () => {
    applications.createEnquiry.mockRejectedValueOnce(Object.assign(new Error(), { code: 'P2002' }));
    expect((await calculate()).status).toBe(201);
    const [first, second] = applications.createEnquiry.mock.calls.map(([data]) => data.reference);
    expect(first).not.toBe(second);
  });

  it('tells the calculator which questions to ask', async () => {
    const { body } = await request(app).get('/api/v1/legalization/services/degree/quote');
    expect(body.fields.map(({ id }) => id)).toEqual([UNIVERSITY]);
  });
});

describe('continuing with a quote', () => {
  it('returns what was entered, without anything private to the team', async () => {
    applications.findQuote.mockResolvedValue(SAVED);
    const { body, headers } = await open();
    expect(headers['cache-control']).toBe('no-store');
    expect(body).toMatchObject({
      customer: { name: 'Asha', phone: '+919876543210' },
      choices: { destination: 'UAE', issuedIn: 'Kerala, India' },
      answers: { [UNIVERSITY]: 'Kerala University' },
    });
    expect(body.fields).toHaveLength(3);
    expect(body).not.toHaveProperty('pricingSnapshot');
    expect(JSON.stringify(body)).not.toContain('private');
  });

  it('does not open unknown, expired or used quotes', async () => {
    applications.findQuote.mockResolvedValue(null);
    expect((await open()).status).toBe(404);
    expect((await open('GWQ-ABCD-2345')).status).toBe(422);
    applications.findQuote.mockResolvedValue({ ...SAVED, application: { number: 42 } });
    expect((await open()).body).toEqual({
      success: true, reference: SAVED.reference, applicationReference: 'GWL-000042',
    });
  });

  it('makes an application at the quoted price from the saved choices', async () => {
    applications.findQuote.mockResolvedValue(SAVED);
    applications.findEnquiry.mockResolvedValue(SAVED);
    expect(problems(await apply())).toEqual([`answers.${NOTES}`]);
    const { status, body } = await apply({
      answers: { [NOTES]: 'Handle with care' }, countryId: INDIA, documentCount: 5, total: '1',
      deliveryAddress: 'Dubai',
    });
    expect(status).toBe(201);
    expect(body.reference).toBe('GWL-000042');
    const [saved, userId] = applications.createApplication.mock.calls[0];
    expect(userId).toBeNull();
    expect(saved).toMatchObject({
      enquiryId: SAVED.id, total: '800.00', countryId: UAE, documentCount: 1, deliveryAddress: 'Dubai',
      answers: [{ value: 'Kerala University' }, { value: 'Handle with care' }],
    });
  });

  it('never makes two applications, or one for a service that is no longer offered', async () => {
    applications.findQuote.mockResolvedValue(SAVED);
    applications.findEnquiry.mockResolvedValue(SAVED);
    const answers = { [NOTES]: 'x' };
    applications.createApplication.mockRejectedValueOnce(Object.assign(new Error(), { code: 'P2002' }));
    expect((await apply({ answers })).body.code).toBe('CONVERTED');
    repository.findOffer.mockResolvedValue({ ...OFFER, countries: [{ id: INDIA }] });
    expect((await apply({ answers })).body.code).toBe('UNAVAILABLE');
    repository.findVisibleServiceBySlug.mockResolvedValue(null);
    expect((await apply({ answers })).status).toBe(404);
  });
});
