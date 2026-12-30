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
const { isOptionOffered, optionsByField } = await import(
  '../../src/modules/legalization/legalization.options.js'
);
const { checkAnswers } = await import('../../src/modules/legalization/applications.validation.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');

const ADMIN = '/api/v1/legalization/admin';
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [SERVICE, UAE, INDIA, KERALA, NORMAL, WORK, LIST, OTHER_LIST] = [1, 2, 3, 4, 5, 6, 7, 8].map(guid);
const [PURPOSE, DELIVERY, STUDY, JOB, COURIER, PICKUP] = [11, 12, 13, 14, 15, 16].map(guid);
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: 'u', role });
const ref = (id) => ({ id });

const option = (id, label, extra) => ({
  id, label, value: label.toLowerCase(), description: null, extraFee: '0', extraFeePer: 'APPLICATION',
  currency: 'INR', services: [], countries: [], states: [], dependsOn: [], ...extra,
});
const select = (id, options, extra) => ({
  id, type: 'SELECT', label: id === PURPOSE ? 'Purpose' : 'Delivery', serviceId: null,
  isRequired: false, isInCalculator: false, helpText: null,
  optionList: { isActive: true, options }, ...extra,
});
const PURPOSES = [option(STUDY, 'Study'), option(JOB, 'Job', { countries: [ref(UAE)] })];
const DELIVERIES = [
  option(COURIER, 'Courier', { extraFee: '250', dependsOn: [ref(JOB)] }),
  option(PICKUP, 'Pickup'),
];
const VISA = {
  id: WORK, name: 'Work', description: null, extraFee: '100', extraFeePer: 'DOCUMENT',
  currency: 'INR', services: [], countries: [ref(UAE)], states: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  as('SUPER_ADMIN');
  repository.findValuesLike.mockResolvedValue([]);
  repository.findOptionLinks.mockResolvedValue([]);
  repository.findLastPosition.mockResolvedValue(4);
  repository.createItem.mockImplementation(async (resource, data) => data);
  repository.updateItem.mockImplementation(async (resource, id, data) => data);
});

describe('rules', () => {
  it('offers a limited option only after a matching choice', () => {
    const limited = { services: [ref('s')], countries: [ref('a'), ref('b')], states: [] };
    expect(isOptionOffered(limited, { serviceId: 's', countryId: 'b' })).toBe(true);
    expect(isOptionOffered(limited, { serviceId: 's' })).toBe(false);
    expect(isOptionOffered(limited, { serviceId: 'x', countryId: 'a' })).toBe(false);
    expect(isOptionOffered({ services: [], countries: [], states: [] }, {})).toBe(true);
  });

  it('follows dependencies over several dropdowns, but not through a choice that fell away', () => {
    const chain = [
      { id: 'c', type: 'SELECT', options: [{ id: 'c1', dependsOn: ['b1'] }] },
      { id: 'b', type: 'SELECT', options: [{ id: 'b1', dependsOn: ['a1'] }] },
      { id: 'a', type: 'SELECT', options: [{ id: 'a1' }, { id: 'a2' }] },
    ];
    const ids = (answers) =>
      [...optionsByField(chain, answers)].map(([id, list]) => [id, list.map((item) => item.id)]);
    expect(ids({ a: 'a1', b: 'b1' })).toEqual([['c', ['c1']], ['b', ['b1']], ['a', ['a1', 'a2']]]);
    expect(ids({ a: 'a2', b: 'b1' })).toEqual([['c', []], ['b', []], ['a', ['a1', 'a2']]]);
  });

  it('keeps an unchanged answer exactly as it was saved', () => {
    const field = { id: 'f', type: 'SELECT', label: 'Kind', isRequired: true };
    const saved = { fieldId: 'f', type: 'SELECT', label: 'Kind', value: 'old', text: 'Old name' };
    const renamed = [{ ...field, options: [{ id: 'old', label: 'New name', value: 'x' }] }];
    const removed = [{ ...field, options: [{ id: 'new', label: 'Other', value: 'y' }] }];
    for (const fields of [renamed, removed]) {
      expect(checkAnswers(fields, { f: 'old' }, [saved])).toEqual({ saved: [saved], problems: [] });
    }
    expect(checkAnswers(removed, { f: 'old' }).problems).toHaveLength(1);
    expect(checkAnswers(removed, { f: 'new' }, [saved]).saved).toEqual([
      { ...saved, value: 'new', text: 'Other', code: 'y' },
    ]);
  });
});

describe('managing options', () => {
  const OPTION = { optionListId: LIST, label: 'New Job!', serviceIds: [SERVICE], extraFee: '99.5' };

  it('makes a unique value, adds it last, and saves limits as relations', async () => {
    repository.findValuesLike.mockResolvedValue(['new-job', 'New-Job-2']);
    const { status } = await request(app).post(`${ADMIN}/options`).send(OPTION);
    expect(status).toBe(201);
    expect(repository.findValuesLike.mock.calls[0].slice(1)).toEqual(['new-job', { optionListId: LIST }]);
    expect(repository.createItem.mock.calls[0][1]).toMatchObject({
      value: 'new-job-3',
      sortOrder: 5,
      services: { connect: [ref(SERVICE)] },
      dependsOn: { connect: [] },
    });
    expect((await request(app).post(`${ADMIN}/options`).send({ ...OPTION, value: 'a b' })).status).toBe(422);
  });

  it('keeps the value when an option is renamed', async () => {
    repository.findItem.mockResolvedValue({ id: STUDY, value: 'study', sortOrder: 7, archivedAt: null });
    const { status } = await request(app).put(`${ADMIN}/options/${STUDY}`).send(OPTION);
    expect(status).toBe(200);
    expect(repository.updateItem.mock.calls[0][2]).toMatchObject({
      label: 'New Job!', value: 'study', sortOrder: 7, services: { set: [ref(SERVICE)] },
    });
  });

  it.each([
    ['of the same group', [{ id: JOB, optionListId: LIST, dependsOn: [] }]],
    ['that wait for each other', [
      { id: STUDY, optionListId: LIST, dependsOn: [] },
      { id: JOB, optionListId: OTHER_LIST, dependsOn: [ref(PICKUP)] },
      { id: PICKUP, optionListId: guid(9), dependsOn: [ref(STUDY)] },
    ]],
  ])('refuses dependencies %s', async (name, links) => {
    repository.findItem.mockResolvedValue({ id: STUDY, value: 'study', archivedAt: null });
    repository.findOptionLinks.mockResolvedValue(links);
    const { status, body } = await request(app)
      .put(`${ADMIN}/options/${STUDY}`)
      .send({ ...OPTION, dependsOnIds: [JOB] });
    expect(status).toBe(422);
    expect(body.details[0].field).toBe('body.dependsOnIds');
  });

  it('saves the order of a list, and only for admins', async () => {
    const reorder = (resource) =>
      request(app).post(`${ADMIN}/${resource}/reorder`).send({ ids: [JOB, STUDY] });
    expect((await reorder('options')).status).toBe(200);
    expect(repository.reorderItems.mock.calls[0][1]).toEqual([JOB, STUDY]);
    expect((await reorder('countries')).status).toBe(404);
    as(null);
    expect((await reorder('options')).status).toBe(401);
    expect(repository.reorderItems).toHaveBeenCalledTimes(1);
  });

  it('protects standard groups, and whatever options are limited to', async () => {
    repository.findItem.mockResolvedValue({ id: LIST, key: 'DOCUMENT_TYPE', archivedAt: null });
    const archive = await request(app)
      .patch(`${ADMIN}/option-lists/${LIST}/archive`)
      .send({ isArchived: true });
    expect(archive.status).toBe(409);
    await request(app).post(`${ADMIN}/option-lists/bulk`).send({ ids: [LIST], action: 'archive' });
    expect(repository.updateItems.mock.calls[0][1]).toMatchObject({ key: null });

    repository.findItem.mockResolvedValue({ id: UAE, archivedAt: new Date() });
    repository.countLimited.mockResolvedValue(1);
    const removal = await request(app).delete(`${ADMIN}/countries/${UAE}`);
    expect([removal.status, removal.body.code]).toEqual([409, 'IN_USE']);
    expect(repository.deleteItem).not.toHaveBeenCalled();
  });
});

describe('customers', () => {
  const ESTIMATE = '/api/v1/legalization/services/degree/quote';
  const quote = (extra) =>
    request(app).post('/api/v1/legalization/quotes').send({
      name: 'Asha', email: 'asha@example.com', phone: '+919876543210', service: 'degree',
      countryId: UAE, stateId: KERALA, documentCount: 2, ...extra,
    });

  beforeEach(() => {
    repository.findVisibleServiceBySlug.mockResolvedValue({ id: SERVICE, slug: 'degree' });
    repository.findOffer.mockResolvedValue({
      isActive: true, isPublished: true, category: { isActive: true }, hasMappings: false, mappings: [],
    });
    repository.findActiveChoices.mockResolvedValue({
      countries: [{ id: UAE, name: 'UAE' }, { id: INDIA, name: 'India' }],
      states: [{ id: KERALA, name: 'Kerala', countryId: INDIA }],
      cities: [], visaCategories: [VISA], translationOptions: [],
    });
    repository.findState.mockResolvedValue({ id: KERALA, countryId: INDIA });
    repository.findMatchingPrices.mockResolvedValue([{
      id: 'r', name: null, serviceId: SERVICE, countryId: null, originCountryId: null, stateId: null,
      processingOptionId: null, mode: 'FIXED', currency: 'INR', quantityMin: 1, quantityMax: null,
      startsOn: null, endsOn: null, discounts: [], taxes: [], isPublished: true, isActive: true,
      createdAt: new Date('2026-01-01'),
      charges: [{ type: 'SERVICE', name: '', amount: '1000', per: 'APPLICATION', isTaxable: false }],
    }]);
    repository.findActiveProcessingOptions.mockResolvedValue([{
      id: NORMAL, name: 'Normal', description: null, daysMin: 5, daysMax: 7, extraFee: '0',
      extraFeePer: 'APPLICATION', currency: 'INR', isForAllServices: true,
    }]);
    repository.findMatchingProcessingTimes.mockResolvedValue([]);
    repository.findActiveFields.mockResolvedValue([
      select(PURPOSE, PURPOSES, { isInCalculator: true }),
      select(DELIVERY, DELIVERIES),
      select(guid(19), [], { isRequired: true }),
    ]);
    repository.findChosenExtras.mockImplementation(async ({ visaCategoryId, optionIds = [] }) => [
      ...(visaCategoryId ? [VISA] : []),
      ...DELIVERIES.filter(({ id, extraFee }) => optionIds.includes(id) && extraFee !== '0')
        .map(({ label, ...rest }) => ({ ...rest, name: label })),
    ]);
    applications.createEnquiry.mockImplementation(async (data) => ({
      ...data, service: { name: 'Degree', slug: 'degree' },
    }));
  });

  it('get the options for their places, and are always asked what changes the price', async () => {
    const { body } = await request(app).get(ESTIMATE);
    expect(body.visaCategories).toEqual([]);
    expect(body.fields.map(({ id }) => id)).toEqual([PURPOSE, DELIVERY]);
    expect(body.fields[0].options.map(({ id }) => id)).toEqual([STUDY]);
    expect(body.fields[1].options[0]).toMatchObject({ dependsOn: [JOB], extraFee: '250' });

    const there = await request(app).get(ESTIMATE).query({ countryId: UAE });
    expect(there.body.visaCategories).toMatchObject([{ id: WORK, name: 'Work' }]);
    expect(there.body.fields[0].options.map(({ id }) => id)).toEqual([STUDY, JOB]);
  });

  it('pay the charges of what they chose, which is saved by name', async () => {
    applications.findLabels.mockResolvedValue({ visaCategory: 'Work', processingOption: 'Normal' });
    const { status, body } = await quote({
      visaCategoryId: WORK, answers: { [PURPOSE]: JOB, [DELIVERY]: COURIER },
    });
    expect(status).toBe(201);
    expect(body.quote.total).toBe('1450.00');
    const [saved] = applications.createEnquiry.mock.calls[0];
    expect(saved).toMatchObject({
      labels: { visaCategory: 'Work', processingOption: 'Normal', translationOption: null },
      answers: [
        { value: JOB, text: 'Job', code: 'job' },
        { value: COURIER, text: 'Courier', code: 'courier', isPriced: true },
      ],
    });
  });

  it('cannot choose what is not offered to them', async () => {
    const problems = async (extra) =>
      (await quote(extra)).body.details?.map(({ field }) => field.replace('body.', ''));
    expect(await problems({ countryId: INDIA, visaCategoryId: WORK })).toEqual(['visaCategoryId']);
    expect(await problems({ countryId: INDIA, answers: { [PURPOSE]: JOB } })).toEqual([
      `answers.${PURPOSE}`,
    ]);
    expect(await problems({ answers: { [PURPOSE]: STUDY, [DELIVERY]: COURIER } })).toEqual([
      `answers.${DELIVERY}`,
    ]);
    expect(applications.createEnquiry).not.toHaveBeenCalled();
  });
});

it('keeps old names and the price when staff save an application without changing its options', async () => {
  const current = {
    id: guid(20), number: 1, status: 'PENDING', serviceId: SERVICE, countryId: null,
    originCountryId: null, stateId: null, cityId: null, visaCategoryId: WORK, processingOptionId: null,
    translationOptionId: null, translationPages: 0, documentCount: 1, enquiryId: null, total: '700.00',
    labels: { visaCategory: 'Work permit' }, service: { name: 'Degree' },
    answers: [{ fieldId: DELIVERY, type: 'SELECT', label: 'Delivery', value: COURIER, text: 'Post', isPriced: true }],
  };
  applications.findApplication.mockResolvedValue(current);
  applications.findLabels.mockResolvedValue({ visaCategory: 'Employment' });
  applications.updateApplication.mockImplementation(async (id, data) => ({ ...current, ...data }));
  repository.findOffer.mockResolvedValue({ isActive: true, mappings: [] });
  repository.findActiveFields.mockResolvedValue([select(DELIVERY, [option(PICKUP, 'Pickup')])]);
  const { status } = await request(app).put(`${ADMIN}/applications/${current.id}`).send({
    customerName: 'Asha', email: 'asha@example.com', serviceId: SERVICE, visaCategoryId: WORK,
    documentCount: 1, answers: { [DELIVERY]: COURIER },
  });
  expect(status).toBe(200);
  const [, saved] = applications.updateApplication.mock.calls[0];
  expect(saved).toMatchObject({ labels: { visaCategory: 'Work permit' }, answers: current.answers });
  expect(saved).not.toHaveProperty('total');
});
