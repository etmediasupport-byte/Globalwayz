import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/modules/legalization/legalization.repository.js');
// No form templates, so the questions of the service are used.
vi.mock('../../src/modules/legalization/forms.repository.js', () => ({
  findAssignedForms: async () => [],
}));
vi.mock('../../src/modules/legalization/applications.repository.js');

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const {
  applyRule, availableOptions, describeConflict, findConflict, getDestinations, pickRule,
} = await import('../../src/modules/legalization/legalization.pricing.js');
const { divide, fromHundredths, toHundredths } = await import('../../src/utils/money.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');

const ADMIN = '/api/v1/legalization/admin';
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [SERVICE, UAE, INDIA, KERALA, NORMAL, EXPRESS, ENQUIRY] = [1, 2, 3, 4, 5, 6, 7].map(guid);
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });

const charge = (type, amount, per = 'APPLICATION', extra) => ({
  type,
  name: '',
  amount,
  per,
  isTaxable: false,
  ...extra,
});
const rule = (extra) => ({
  id: 'general',
  name: null,
  serviceId: SERVICE,
  countryId: null,
  originCountryId: null,
  stateId: null,
  processingOptionId: null,
  mode: 'FIXED',
  currency: 'INR',
  quantityMin: 1,
  quantityMax: null,
  startsOn: null,
  endsOn: null,
  charges: [charge('SERVICE', '1000.00')],
  discounts: [],
  taxes: [],
  isPublished: true,
  isActive: true,
  createdAt: new Date('2026-01-01'),
  ...extra,
});
const option = (id, name, extraFee, extra) => ({
  id,
  name,
  description: null,
  daysMin: 5,
  daysMax: 7,
  extraFee,
  extraFeePer: 'APPLICATION',
  currency: 'INR',
  isForAllServices: true,
  ...extra,
});

beforeEach(() => vi.resetAllMocks());

describe('money', () => {
  it('never loses a hundredth', () => {
    expect(fromHundredths(toHundredths('0.1') + toHundredths('0.2'))).toBe('0.30');
    expect(fromHundredths(toHundredths(1500.5))).toBe('1500.50');
    expect([divide(5n, 2n), divide(4n, 3n), divide(5n, 3n)]).toEqual([3n, 1n, 2n]);
  });
});

describe('choosing a rule', () => {
  const choices = { processingOptionId: EXPRESS, documentCount: 3, day: '2026-06-15' };
  const express = rule({ id: 'express', processingOptionId: EXPRESS, processingOption: { name: 'Express' } });
  const country = rule({ id: 'country', originCountryId: INDIA });
  const state = rule({ id: 'state', originCountryId: INDIA, stateId: KERALA });
  const destination = rule({ id: 'destination', countryId: UAE });

  it('uses destination, then state, then country, then speed, in any order of the rules', () => {
    const order = [destination, state, country, express, rule()];
    for (let skip = 0; skip < order.length; skip += 1) {
      const rules = order.slice(skip);
      expect(pickRule(rules, choices)).toBe(order[skip]);
      expect(pickRule(rules.toReversed(), choices)).toBe(order[skip]);
    }
    expect(pickRule([], choices)).toBeNull();
  });

  it.each([
    ['for another speed', { processingOptionId: NORMAL, processingOption: { name: 'Normal' } }],
    ['for fewer documents', { quantityMax: 2 }],
    ['for more documents', { quantityMin: 4 }],
    ['that starts tomorrow', { startsOn: new Date('2026-06-16') }],
    ['that ended yesterday', { endsOn: new Date('2026-06-14') }],
    ['that is inactive', { isActive: false }],
  ])('leaves out a rule %s', (name, extra) => {
    expect(pickRule([rule({ countryId: UAE, ...extra })], choices)).toBeNull();
  });

  it('includes the first and last day and quantity', () => {
    const day = new Date('2026-06-15');
    const exact = rule({ quantityMin: 3, quantityMax: 3, startsOn: day, endsOn: day });
    expect(pickRule([exact], choices)).toBe(exact);
  });

  it('prefers a draft over the live rule it will replace', () => {
    const draft = rule({ id: 'draft', isPublished: false, createdAt: new Date('2025-01-01') });
    expect(pickRule([rule(), draft], choices)).toBe(draft);
    expect(pickRule([destination, draft], choices)).toBe(destination);
  });
});

describe('conflicts', () => {
  const day = (text) => new Date(text);
  const conflict = (a, b) =>
    findConflict([rule({ id: 'a', ...a }), rule({ id: 'b', ...b })], ['a']) !== null;

  it.each([
    [true, {}, {}],
    [true, { quantityMax: 5 }, { quantityMin: 5 }],
    [false, { quantityMax: 5 }, { quantityMin: 6 }],
    [true, { endsOn: day('2026-06-30') }, { startsOn: day('2026-06-30') }],
    [false, { endsOn: day('2026-06-30') }, { startsOn: day('2026-07-01') }],
    [true, { startsOn: day('2026-01-01') }, { quantityMin: 2, quantityMax: 3 }],
    [false, { countryId: UAE }, {}],
    [false, { processingOptionId: EXPRESS }, {}],
    [false, { isPublished: false }, {}],
    [false, {}, { isActive: false }],
  ])('%s for %o and %o', (expected, a, b) => {
    expect(conflict(a, b)).toBe(expected);
    expect(conflict(b, a)).toBe(expected);
  });

  it('counts only the rules that were changed, and names the other one', () => {
    const rules = [rule({ id: 'a' }), rule({ id: 'b', name: 'Old price', quantityMax: 4 })];
    expect(findConflict(rules, ['c'])).toBeNull();
    expect(describeConflict(findConflict(rules, ['a']))).toContain(
      '“Old price”, already sets this price for 1 to 4 documents on any day',
    );
  });
});

describe('calculating', () => {
  const none = { option: null, translation: null, documentCount: 1, translationPages: 0 };

  it('adds charges per document and per application, then discounts, then taxes', () => {
    const price = applyRule(
      rule({
        charges: [
          charge('SERVICE', '1000.00', 'DOCUMENT', { isTaxable: true }),
          charge('GOVERNMENT', '50.50', 'DOCUMENT'),
          charge('COURIER', '200.00', 'APPLICATION', { isTaxable: true }),
          charge('ADDITIONAL', '99.99', 'APPLICATION', { name: 'Notary' }),
          charge('TRANSLATION', '500.00', 'PAGE'),
        ],
        discounts: [
          { name: 'Bulk', kind: 'PERCENT', value: '10.00', appliesTo: 'SERVICE', quantityMin: 3 },
          { name: 'Large', kind: 'PERCENT', value: '50.00', appliesTo: 'ALL', quantityMin: 10 },
        ],
        taxes: [{ name: 'GST', rate: '18' }],
      }),
      { ...none, documentCount: 3 },
    );
    // 3000 + 151.50 + 200 + 99.99 = 3451.49; minus 300; plus 18% of 2700 + 200.
    expect(price).toMatchObject({
      subtotal: '3451.49',
      discounts: [{ name: 'Bulk', amount: '300.00' }],
      taxes: [{ name: 'GST', rate: '18', amount: '522.00' }],
      total: '3673.49',
      currency: 'INR',
    });
    expect(price.lines.map(({ name, quantity, amount }) => [name, quantity, amount])).toEqual([
      ['Service fee', 3, '3000.00'],
      ['Government or authority fee', 3, '151.50'],
      ['Courier or delivery fee', 1, '200.00'],
      ['Notary', 1, '99.99'],
    ]);
  });

  it('spreads a discount over what is taxed and what is not, and never below zero', () => {
    const charges = [
      charge('SERVICE', '100.00', 'APPLICATION', { isTaxable: true }),
      charge('GOVERNMENT', '200.00'),
    ];
    const taxes = [{ name: 'GST', rate: '10' }];
    const discount = (value, kind = 'AMOUNT', appliesTo = 'ALL') => ({
      name: 'D', kind, value, appliesTo, quantityMin: 1,
    });
    const price = (...discounts) => applyRule(rule({ charges, taxes, discounts }), none);
    expect(price(discount('30.00'))).toMatchObject({ total: '279.00', taxes: [{ amount: '9.00' }] });
    expect(price(discount('0.01')).total).toBe('309.99');
    expect(price(discount('500.00', 'AMOUNT', 'SERVICE'))).toMatchObject({
      discounts: [{ amount: '100.00' }],
      taxes: [],
      total: '200.00',
    });
    expect(price(discount('500.00')).problem).toBe('The price is zero');
  });

  it('uses the charge of the speed and translation, unless the rule has its own', () => {
    const choices = {
      documentCount: 2,
      translationPages: 4,
      option: option(EXPRESS, 'Express', '700.00', { extraFeePer: 'DOCUMENT' }),
      translation: { pricePerPage: '300', currency: 'INR' },
    };
    expect(applyRule(rule(), choices).total).toBe('3600.00');
    const own = [charge('PROCESSING', '0.00'), charge('TRANSLATION', '100.00', 'PAGE')];
    const charges = [...rule().charges, ...own];
    expect(applyRule(rule({ charges }), choices).total).toBe('1400.00');
  });

  it('never adds amounts in different currencies, and never gives a price of zero', () => {
    const choices = { ...none, option: option(EXPRESS, 'Express', '700.00') };
    expect(applyRule(rule({ currency: 'AED' }), choices).problem).toContain('is in INR');
    expect(applyRule(rule({ currency: 'AED' }), none)).toMatchObject({ currency: 'AED', total: '1000.00' });
    for (const extra of [{ charges: [] }, { charges: [charge('SERVICE', '0.00')] }, { mode: 'CUSTOM_QUOTE' }]) {
      expect(applyRule(rule(extra), none)).toEqual({ problem: expect.any(String) });
      expect(applyRule(rule(extra), choices)).toEqual({ problem: expect.any(String) });
    }
  });
});

it('offers speeds everywhere, or only where a service or place adds them', () => {
  const options = [
    option('a', 'Normal', '0'),
    option('b', 'Express', '700'),
    option('c', 'Urgent', '900', { isForAllServices: false }),
    option('d', 'Super', '999', { isForAllServices: false }),
  ];
  const time = (id, extra) => ({
    processingOptionId: id, countryId: null, isAvailable: true, daysMin: null, daysMax: null,
    extraFee: null, ...extra,
  });
  const offered = availableOptions(options, [
    time('a', { isAvailable: false }),
    time('b', { extraFee: '50', countryId: UAE }),
    time('b', { isAvailable: false }),
    time('c', { daysMin: 1, daysMax: 2 }),
  ]);
  expect(offered).toMatchObject([
    { name: 'Express', extraFee: '50.00', daysMin: 5 },
    { name: 'Urgent', extraFee: '900.00', daysMin: 1, daysMax: 2 },
  ]);
});

describe('API', () => {
  const LIVE = {
    isActive: true, isPublished: true, category: { isActive: true }, hasMappings: false, mappings: [],
  };
  const OPTIONS = [option(EXPRESS, 'Express', '700'), option(NORMAL, 'Normal', '0')];
  const QUOTE = '/api/v1/legalization/services/degree/quote';

  beforeEach(() => {
    repository.findVisibleServiceBySlug.mockResolvedValue({ id: SERVICE, slug: 'degree' });
    repository.findOffer.mockResolvedValue(LIVE);
    repository.findMatchingPrices.mockResolvedValue([rule({ quantityMax: 5, name: 'Secret name' })]);
    repository.findActiveProcessingOptions.mockResolvedValue(OPTIONS);
    repository.findMatchingProcessingTimes.mockResolvedValue([]);
    repository.findActiveFields.mockResolvedValue([]);
    repository.findActiveChoices.mockResolvedValue({
      countries: [], states: [], cities: [], visaCategories: [], translationOptions: [],
    });
    applications.createEnquiry.mockImplementation(async (data) => data);
    applications.createApplication.mockImplementation(async (data) => ({
      ...data, number: 1, status: 'PENDING', service: { name: 'Degree' },
    }));
  });

  it('gives the price of every speed, uses the cheapest, and keeps the rule private', async () => {
    const { body } = await request(app).get(QUOTE);
    expect(body.quote).toMatchObject({
      mode: 'FIXED', total: '1000.00', processingOptionId: NORMAL, documentCount: 1,
      processingOptions: [{ name: 'Express', total: '1700.00' }, { name: 'Normal', total: '1000.00' }],
    });
    expect(JSON.stringify(body)).not.toContain('Secret name');
    const express = await request(app).get(QUOTE).query({ processingOptionId: EXPRESS });
    expect(express.body.quote.total).toBe('1700.00');
  });

  it('asks for a custom quote when there is no price', async () => {
    const { body } = await request(app).get(QUOTE).query({ documentCount: 6 });
    expect(body.quote).toMatchObject({ isOffered: true, mode: 'CUSTOM_QUOTE', total: null });
    expect(body.quote.lines).toBeUndefined();
    expect((await request(app).get(QUOTE).query({ documentCount: 0 })).status).toBe(422);
  });

  it('keeps the price a customer was given, unless the choices change', async () => {
    as('SUPER_ADMIN');
    applications.findEnquiry.mockResolvedValue({
      id: ENQUIRY, serviceId: SERVICE, processingOptionId: NORMAL, translationPages: 0,
      documentCount: 2, total: '800.00', currency: 'INR', quote: { total: '800.00' }, pricingSnapshot: {},
    });
    const create = async (extra) =>
      (
        await request(app).post(`${ADMIN}/applications`).send({
          enquiryId: ENQUIRY, customerName: 'Asha', email: 'asha@example.com', serviceId: SERVICE,
          processingOptionId: NORMAL, documentCount: 2, total: '1.00', ...extra,
        })
      ).body.item.total;
    expect(await create()).toBe('800.00');
    expect(await create({ documentCount: 3 })).toBe('1000.00');
  });

  it('simulates drafts beside what customers get now, for staff only', async () => {
    const draft = rule({ id: 'draft', isPublished: false, charges: [charge('SERVICE', '1200.00')] });
    repository.findMatchingPrices.mockImplementation(async (id, choices, { withDrafts }) =>
      withDrafts ? [rule(), draft] : [rule()],
    );
    const simulate = (query) =>
      request(app).get(`${ADMIN}/prices/simulation`).query({ serviceId: SERVICE, ...query });
    as('STAFF');
    const { body } = await simulate({ day: '2027-01-01' });
    expect(body.simulation.live.quote.total).toBe('1000.00');
    expect(body.simulation.withDrafts).toMatchObject({
      quote: { total: '1200.00' },
      rules: [{ id: 'draft', isUsed: true, isDraft: true }, { id: 'general', isUsed: false }],
    });
    expect((await simulate({ day: 'soon' })).status).toBe(422);
    as('CUSTOMER');
    expect((await simulate()).status).toBe(403);
  });

  const save = (body) => request(app).post(`${ADMIN}/prices`).send({ serviceId: SERVICE, ...body });

  it('saves rules as drafts with tidy amounts', async () => {
    as('SUPER_ADMIN');
    repository.createItem.mockImplementation(async (resource, data) => data);
    const { body } = await save({
      charges: [{ type: 'SERVICE', amount: '5', per: 'DOCUMENT', isTaxable: true }],
      quantityMin: '', quantityMax: '', startsOn: '2026-07-01', endsOn: '',
    });
    expect(body.item).toMatchObject({
      isPublished: false, currency: 'INR', quantityMin: 1, quantityMax: null, endsOn: null,
      startsOn: '2026-07-01T00:00:00.000Z', charges: [{ name: '', amount: '5.00' }],
    });
  });

  const fee = (extra) => ({ type: 'SERVICE', amount: '5', per: 'DOCUMENT', ...extra });
  it.each([
    [{}, 'charges'],
    [{ charges: [fee({ amount: '0' })] }, 'charges'],
    [{ charges: [fee({ amount: '-1' })] }, 'charges.0.amount'],
    [{ charges: [fee({ per: 'PAGE' })] }, 'charges.0.per'],
    [{ charges: [fee()], currency: 'XXX' }, 'currency'],
    [{ charges: [fee()], quantityMin: 5, quantityMax: 2 }, 'quantityMax'],
    [{ charges: [fee()], startsOn: '2026-02-02', endsOn: '2026-02-01' }, 'endsOn'],
    [{ charges: [fee()], taxes: [{ name: 'GST', rate: '101' }] }, 'taxes.0.rate'],
    [
      { charges: [fee()], discounts: [{ name: 'D', kind: 'PERCENT', value: '101', appliesTo: 'ALL' }] },
      'discounts.0.value',
    ],
  ])('refuses the rule %o', async (body, field) => {
    as('SUPER_ADMIN');
    const response = await save(body);
    expect(response.status).toBe(422);
    expect(response.body.details[0].field).toBe(`body.${field}`);
  });
});

describe('country cards', () => {
  const FRANCE = guid(8);
  const country = (id, name, extra) => ({
    id, name, slug: name.toLowerCase(), isoCode: 'XX', flag: null, image: null, sortOrder: 0, isActive: true, ...extra,
  });
  const uae = country(UAE, 'UAE', { image: 'dubai.jpg' });
  const combination = (place, extra) => ({
    countryId: place.id, country: place, originCountryId: null, stateId: null, cityId: null,
    visaCategoryId: null, isActive: true, isPublished: true, ...extra,
  });
  const offer = (...mappings) => ({ id: SERVICE, hasMappings: true, mappings });
  const express = option(EXPRESS, 'Express', '500.00', { daysMin: 1, daysMax: 2 });
  const pricing = (rules, options = [express, option(NORMAL, 'Normal', '0.00')]) =>
    repository.findPricing.mockResolvedValue({ rules, options, times: [] });

  it('shows the lowest price with the time that belongs to it', async () => {
    pricing([
      rule(),
      rule({ id: 'uae', countryId: UAE, charges: [charge('SERVICE', '3000.00')] }),
      rule({ id: 'other', serviceId: guid(9), charges: [charge('SERVICE', '1.00')] }),
    ]);
    const cards = await getDestinations([
      offer(combination(uae), combination(country(FRANCE, 'France'))),
    ]);
    expect(cards.map(({ name, price, time }) => [name, price.total, time.daysMax])).toEqual([
      ['France', '1000.00', 7],
      ['UAE', '3000.00', 7],
    ]);
    expect(cards[1].image).toBe('dubai.jpg');
  });

  it('counts prices for one issuing state only where that state is offered', async () => {
    const kerala = rule({
      id: 'kerala', originCountryId: INDIA, stateId: KERALA, charges: [charge('SERVICE', '600.00')],
      processingOptionId: NORMAL, processingOption: { name: 'Normal' },
    });
    const place = (name) => ({ name, isActive: true });
    const inKerala = {
      originCountryId: INDIA, originCountry: place('India'), stateId: KERALA, state: place('Kerala'),
    };
    pricing([rule(), kerala]);
    const total = async (...rows) => (await getDestinations([offer(...rows)]))[0].price.total;
    expect(await total(combination(uae))).toBe('1000.00');
    expect(await total(combination(uae, inKerala))).toBe('600.00');
  });

  it('has cards without a price, but none for hidden combinations', async () => {
    pricing([rule({ mode: 'CUSTOM_QUOTE' })], []);
    expect(await getDestinations([offer(combination(uae))])).toMatchObject([
      { name: 'UAE', price: null, time: null },
    ]);
    const inactive = country(FRANCE, 'France', { isActive: false });
    expect(
      await getDestinations([
        offer(combination(uae, { isPublished: false }), combination(inactive)),
        { ...offer(), hasMappings: false },
      ]),
    ).toEqual([]);
  });
});
