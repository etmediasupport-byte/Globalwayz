import { readdirSync, readFileSync, rmSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = await vi.hoisted(async () => {
  const { mkdtempSync: make } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  process.env.STORAGE_ROOT = make(`${tmpdir()}/globalwayz-forms-`);
  return process.env.STORAGE_ROOT;
});
vi.mock('../../src/modules/auth/auth.service.js', () => ({ getSessionUser: vi.fn() }));
vi.mock('../../src/integrations/email/mailer.js', () => ({ isEmailConfigured: true, sendEmail: vi.fn() }));
vi.mock('../../src/modules/legalization/legalization.repository.js');
vi.mock('../../src/modules/legalization/applications.repository.js');
vi.mock('../../src/modules/legalization/forms.repository.js');

const { createApp } = await import('../../src/app.js');
const { getSessionUser } = await import('../../src/modules/auth/auth.service.js');
const { arrangeForm, fitsMask, isMet, problemsOf } = await import(
  '../../src/modules/legalization/forms.rules.js'
);
const { detectFileType, deleteUnusedFiles } = await import('../../src/modules/legalization/forms.files.js');
const { defaultSteps } = await import('../../src/modules/legalization/forms.defaults.js');
const { stepsSchema } = await import('../../src/modules/legalization/forms.schema.js');
const { sendEmail } = await import('../../src/integrations/email/mailer.js');
const { AppError } = await import('../../src/utils/AppError.js');
const applications = await import('../../src/modules/legalization/applications.repository.js');
const forms = await import('../../src/modules/legalization/forms.repository.js');
const repository = await import('../../src/modules/legalization/legalization.repository.js');

const API = '/api/v1/legalization';
const ADMIN = `${API}/admin`;
const guid = (n) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
const [SERVICE, UAE, INDIA, KERALA, NORMAL, ENQUIRY, FORM, VERSION, STEP, STEP2] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(guid);
const [NAME, NEEDS, LANGUAGE, PHONE, SCAN, ADDRESS, AGREE, DELIVERY] = [21, 22, 23, 24, 25, 26, 27, 28].map(guid);
const [LIST, YES, NO, LANGUAGES, HINDI, DELIVERIES, COURIER, PICKUP] = [31, 32, 33, 34, 35, 36, 37, 38].map(guid);
const TOKEN = 'a'.repeat(43);
const app = createApp();
const as = (role) => getSessionUser.mockResolvedValue(role && { id: guid(99), role });

const field = (id, type, extra) => ({
  id, type, key: `f_${id.slice(6, 8)}`, label: `Field ${id.slice(6, 8)}`, ...extra,
});
const when = (fieldId, operator, value = '') => ({ match: 'ALL', rules: [{ fieldId, operator, value }] });
const STEPS = stepsSchema.parse([
  { id: STEP, title: 'You', fields: [
    field(NAME, 'TEXT', { isRequired: true, saveAs: 'NAME' }),
    field(PHONE, 'PHONE', { isRequired: true, saveAs: 'PHONE' }),
    field(NEEDS, 'RADIO', { isRequired: true, optionListId: LIST }),
    field(LANGUAGE, 'SELECT', { isRequired: true, optionListId: LANGUAGES, visibleWhen: when(NEEDS, 'EQUALS', YES) }),
  ] },
  { id: STEP2, title: 'Documents', fields: [
    field(SCAN, 'DOCUMENT', { isRequired: true, fileTypes: ['PDF'], maxSizeMb: 1, max: '2' }),
    field(ADDRESS, 'ADDRESS', { saveAs: 'DELIVERY' }),
    field(DELIVERY, 'SELECT', { optionListId: DELIVERIES }),
    field(AGREE, 'CONSENT', { isRequired: true, label: 'I agree' }),
  ] },
]);
const option = (id, label, extra) => ({
  id, label, value: label.toLowerCase(), description: null, extraFee: '0', services: [], countries: [],
  states: [], dependsOn: [], ...extra,
});
const LISTS = [
  { id: LIST, isActive: true, options: [option(YES, 'Yes'), option(NO, 'No')] },
  { id: LANGUAGES, isActive: true, options: [option(HINDI, 'Hindi')] },
  { id: DELIVERIES, isActive: true, options: [option(COURIER, 'Courier', { extraFee: '250' }), option(PICKUP, 'Pickup')] },
];
const version = (extra) => ({
  id: VERSION, templateId: FORM, number: 2, createdAt: new Date(), steps: STEPS, template: { name: 'Form' }, ...extra,
});
const template = (extra) => ({
  id: FORM, name: 'Form', description: null, version: 4, publishedDraft: 3, archivedAt: null,
  publishedVersion: { id: VERSION, number: 2, createdAt: new Date() }, assignments: [], draftSteps: STEPS, ...extra,
});
const assigned = (extra) => ({
  serviceId: null, countryId: null, originCountryId: null, stateId: null,
  template: { publishedVersionId: VERSION }, ...extra,
});
const QUOTE = {
  id: ENQUIRY, reference: 'GWQ-ABCD-2345', name: 'Asha', email: 'asha@example.com', phone: '+919876543210',
  serviceId: SERVICE, service: { name: 'Degree', slug: 'degree' }, countryId: UAE, originCountryId: INDIA,
  stateId: KERALA, cityId: null, visaCategoryId: null, processingOptionId: NORMAL, translationOptionId: null,
  translationPages: 0, documentCount: 1, total: '800.00', currency: 'INR', quote: { total: '800.00' },
  pricingSnapshot: {}, answers: [], application: null,
};
const FILE = { id: guid(50), fieldId: SCAN, name: 'degree.pdf', size: 9 };
const ANSWERS = {
  [NAME]: ' Asha Nair ', [PHONE]: '+91 98765 43211', [NEEDS]: NO, [SCAN]: [FILE.id], [AGREE]: true,
};
const problems = ({ body }) => body.details?.map((item) => item.field.replace('body.answers.', ''));

beforeEach(() => {
  vi.resetAllMocks();
  as('SUPER_ADMIN');
  forms.findAssignedForms.mockResolvedValue([assigned()]);
  forms.findVersion.mockImplementation(async (id) => version({ id }));
  forms.findOptionLists.mockResolvedValue(LISTS);
  forms.findAllPlaces.mockResolvedValue({
    countries: [{ id: UAE, name: 'UAE', isActive: true }, { id: INDIA, name: 'India', isActive: true }],
    states: [{ id: KERALA, name: 'Kerala', countryId: INDIA, isActive: true }],
  });
  forms.findFiles.mockResolvedValue([FILE]);
  forms.findForm.mockResolvedValue(template());
  forms.countFiles.mockResolvedValue(0);
  forms.findUnusedFiles.mockResolvedValue([]);
  forms.createFile.mockImplementation(async (data) => data);
  forms.findTakenTargets.mockResolvedValue([]);
  repository.findState.mockResolvedValue({ id: KERALA, countryId: INDIA });
  repository.findVisibleServiceBySlug.mockResolvedValue({ id: SERVICE, slug: 'degree' });
  repository.findOffer.mockResolvedValue({ isActive: true, hasMappings: false, mappings: [] });
  repository.findMatchingPrices.mockResolvedValue([]);
  repository.findMatchingProcessingTimes.mockResolvedValue([]);
  repository.findActiveProcessingOptions.mockResolvedValue([{
    id: NORMAL, name: 'Normal', daysMin: 1, daysMax: 2, extraFee: '0', extraFeePer: 'APPLICATION',
    currency: 'INR', isForAllServices: true,
  }]);
  repository.findActiveChoices.mockResolvedValue({ countries: [], states: [], cities: [], visaCategories: [], translationOptions: [] });
  applications.findQuote.mockResolvedValue(QUOTE);
  applications.findEnquiry.mockResolvedValue(QUOTE);
  applications.createApplication.mockImplementation(async (data) => ({
    ...data, number: 42, status: 'PENDING', service: { name: 'Degree' },
  }));
});
afterAll(() => rmSync(storage, { recursive: true, force: true }));

describe('rules', () => {
  it('are the same in the browser', () => {
    const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(read('../../../frontend/src/utils/formRules.js')).toBe(
      read('../../src/modules/legalization/forms.rules.js'),
    );
  });

  it('evaluates conditions', () => {
    const values = { a: 'x', many: ['p', 'q'], n: '10', d: '2026-05-01' };
    const met = (fieldId, operator, value) => isMet(when(fieldId, operator, value), values);
    expect([met('a', 'EQUALS', 'x'), met('many', 'EQUALS', 'q'), met('none', 'EMPTY')]).toEqual([true, true, true]);
    expect([met('n', 'GREATER', '9'), met('d', 'LESS', '2026-06-01'), met('none', 'LESS', '5')]).toEqual([true, true, false]);
    const rules = [{ fieldId: 'a', operator: 'EQUALS', value: 'x' }, { fieldId: 'n', operator: 'EMPTY', value: '' }];
    expect(isMet({ match: 'ALL', rules }, values)).toBe(false);
    expect(isMet({ match: 'ANY', rules }, values)).toBe(true);
  });

  it('ignores what was filled in before a field was hidden, through several fields', () => {
    const form = { fixedOptionIds: [], steps: [{ id: 's', visibleWhen: null, fields: [
      { id: 'a', type: 'TEXT' },
      { id: 'b', type: 'TEXT', visibleWhen: when('a', 'EQUALS', 'yes') },
      { id: 'c', type: 'TEXT', visibleWhen: when('b', 'FILLED') },
    ] }] };
    const ids = (values) => arrangeForm(form, values).steps[0].fields.map(({ id }) => id);
    expect(ids({ a: 'yes', b: 'x' })).toEqual(['a', 'b', 'c']);
    expect(ids({ a: 'no', b: 'x' })).toEqual(['a']);
  });

  it.each([
    [{ type: 'TEXT', min: '3' }, 'ab', 1],
    [{ type: 'TEXT', max: '3' }, 'abcd', 1],
    [{ type: 'TEXT', format: 'LETTERS' }, 'അഷ Nair', 0],
    [{ type: 'TEXT', format: 'DIGITS' }, '12a', 1],
    [{ type: 'TEXT', format: 'CUSTOM', mask: 'A9999999' }, 'M1234567', 0],
    [{ type: 'NUMBER', min: '1', max: '10' }, '11', 1],
    [{ type: 'NUMBER', min: '-5' }, '-4.5', 0],
    [{ type: 'DATE', max: 'TODAY' }, '2026-06-16', 1],
    [{ type: 'DATE', min: '2026-01-01', max: 'TODAY' }, '2026-06-15', 0],
    [{ type: 'DATE' }, '2026-02-30', 1],
    [{ type: 'CHECKBOXES', min: '2' }, ['a'], 1],
    [{ type: 'ADDRESS' }, { line1: 'x' }, 2],
    [{ type: 'TEXT' }, ['x'], 1],
    [{ type: 'CONSENT', isRequired: true }, false, 1],
  ])('checks %o with %o', (item, value, count) => {
    expect(problemsOf(item, value, '2026-06-15')).toHaveLength(count);
  });

  it('shows an example of a pattern', () => {
    const field = { type: 'TEXT', format: 'CUSTOM', mask: 'A9999999' };
    expect(problemsOf(field, 'x')).toEqual([['', 'Write it like A1234567']]);
  });

  it('knows files by their contents', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7'))).toBe('PDF');
    expect(detectFileType(Buffer.from('<html>'))).toBeNull();
    expect(detectFileType(Buffer.from('PK\x03\x04 word/document.xml'))).toBe('DOCX');
    expect(detectFileType(Buffer.from('PK\x03\x04 word/document.xml word/vbaProject.bin'))).toBeNull();
    expect(fitsMask('AB-1', 'AA-9') && !fitsMask('AB 1', 'AA-9')).toBe(true);
  });
});

describe('building', () => {
  const save = (body) => request(app).put(`${ADMIN}/forms/${FORM}`).send({ version: 4, steps: STEPS, ...body });

  it('starts with the customer, or as a copy', async () => {
    forms.createForm.mockImplementation(async (data) => ({ ...data, assignments: [] }));
    const { status, body } = await request(app).post(`${ADMIN}/forms`).send({ name: 'New' });
    expect(status).toBe(201);
    expect(body.form.steps[0].fields.map(({ saveAs }) => saveAs)).toEqual(['NAME', 'EMAIL', 'PHONE', '']);
    expect(body.form.steps.map(({ title, isEnabled }) => [title, isEnabled])).toEqual([
      ['Applicant information', true], ['Apostille details', true], ['Delivery address', true],
      ['Documents', false], ['Review and submit', true],
    ]);
    const copy = await request(app).post(`${ADMIN}/forms`).send({ name: 'Copy', copyOf: FORM });
    expect(copy.body.form.steps).toEqual(STEPS);
    expect(forms.createForm.mock.lastCall[0]).not.toHaveProperty('assignments');
  });

  it('saves drafts that are not complete, but does not publish them', async () => {
    forms.saveDraft.mockResolvedValue(template({ version: 5 }));
    forms.findOptionLists.mockResolvedValue([]);
    const steps = [
      { id: STEP, title: '', fields: [
        field(LANGUAGE, 'SELECT', { visibleWhen: when(NEEDS, 'EQUALS', YES) }),
        field(NEEDS, 'TEXT', { key: 'f_23', min: '5', max: '2' }),
      ] },
      { id: STEP2, title: 'Empty', fields: [] },
    ];
    expect((await save({ steps })).body.form).toMatchObject({ version: 5, hasUnpublishedChanges: true });
    const { status, body } = await save({ steps, isPublishing: true });
    expect([status, body.code]).toEqual([422, 'FORM_INCOMPLETE']);
    expect(body.details.map((item) => item.field)).toEqual([STEP, LANGUAGE, LANGUAGE, NEEDS, NEEDS, STEP2]);
    expect(forms.publishForm).not.toHaveBeenCalled();
  });

  it('accepts the default form, with each part of the application once and the overview last', async () => {
    forms.publishForm.mockResolvedValue(template());
    const steps = defaultSteps(DELIVERIES);
    expect((await save({ steps, isPublishing: true })).status).toBe(200);

    const [customer, order, delivery, documents, review] = steps;
    const wrong = [review, order, { ...order, id: guid(70), fields: [{ ...order.fields[0], id: guid(71), key: 'again' }] }];
    const { body } = await save({ steps: [customer, delivery, documents, ...wrong], isPublishing: true });
    expect(body.details).toEqual([
      { field: review.fields[0].id, message: 'Move this to the last step' },
      { field: guid(71), message: 'The form has this already' },
    ]);
    const off = steps.map((step) => ({ ...step, isEnabled: false }));
    expect((await save({ steps: off, isPublishing: true })).body.details).toEqual([
      { field: 'steps', message: 'Turn on at least one step' },
    ]);
  });

  it('refuses a condition about an option that is not in the group', async () => {
    const steps = structuredClone(STEPS);
    steps[0].fields[3].visibleWhen.rules[0].value = HINDI;
    const { body } = await save({ steps, isPublishing: true });
    expect(body.details).toEqual([
      { field: LANGUAGE, message: 'Choose the value of the condition again' },
    ]);
  });

  it('publishes a complete form as a new version, and notices other changes', async () => {
    forms.publishForm.mockResolvedValueOnce(template({ version: 5, publishedDraft: 5 })).mockResolvedValue(null);
    expect((await save({ isPublishing: true })).body.form.hasUnpublishedChanges).toBe(false);
    expect(forms.publishForm.mock.calls[0].slice(0, 2)).toEqual([FORM, 4]);
    expect((await save({ isPublishing: true })).body.code).toBe('CONFLICT');
  });

  it('keeps one form for each place', async () => {
    const settings = (assignments) =>
      request(app).put(`${ADMIN}/forms/${FORM}/settings`).send({ name: 'Form', assignments });
    forms.saveSettings.mockResolvedValue(template());
    const place = { serviceId: SERVICE, stateId: KERALA };
    expect((await settings([place, place, {}])).status).toBe(200);
    expect(forms.saveSettings.mock.calls[0][1].assignments).toMatchObject([
      { targetKey: `${SERVICE}:-:${INDIA}:${KERALA}`, originCountryId: INDIA },
      { targetKey: '-:-:-:-' },
    ]);
    forms.findTakenTargets.mockResolvedValue([{ template: { name: 'Other' }, service: { name: 'Degree' } }]);
    const taken = await settings([place]);
    expect([taken.status, taken.body.message]).toEqual([409, '“Other” is already used for: Degree']);
  });

  it('is only for admins, and deletes only archived forms', async () => {
    expect((await request(app).delete(`${ADMIN}/forms/${FORM}`)).status).toBe(409);
    as(null);
    expect((await save()).status).toBe(401);
    expect((await request(app).get(`${ADMIN}/forms`)).status).toBe(401);
  });
});

describe('filling in', () => {
  const open = () => request(app).post(`${API}/quotes/open`).send({ token: TOKEN });
  const submit = (answers, formVersionId = VERSION) =>
    request(app).post(`${API}/quotes/submit`).send({ token: TOKEN, formVersionId, answers });

  it('uses the closest form, with what is known filled in', async () => {
    forms.findAssignedForms.mockResolvedValue([
      assigned({ countryId: UAE, stateId: KERALA, template: { publishedVersionId: guid(81) } }),
      assigned({ serviceId: SERVICE, template: { publishedVersionId: guid(82) } }),
      assigned({ template: { publishedVersionId: guid(83) } }),
    ]);
    const { body } = await open();
    expect(body.form.versionId).toBe(guid(82));
    expect(body.fields).toEqual([]);
    expect(body.form.steps[0].fields[0].defaultValue).toBe('Asha');
    const delivery = body.form.steps[1].fields.find(({ id }) => id === DELIVERY);
    expect(delivery.options).toMatchObject([{ id: COURIER, extraFee: '250' }, { id: PICKUP }]);
    expect(delivery.isFixed).toBe(false);
    expect(repository.findActiveFields).not.toHaveBeenCalled();
  });

  it('saves the version, the answers and the files with the quoted price', async () => {
    const { status, body } = await submit({
      ...ANSWERS, [LANGUAGE]: HINDI,
      [ADDRESS]: { line1: 'MG Road 1', line2: '', city: 'Kochi', postalCode: '682001', countryId: INDIA, stateId: KERALA },
    });
    expect([status, body.reference]).toEqual([201, 'GWL-000042']);
    const [saved, userId, fileIds] = applications.createApplication.mock.calls[0];
    expect([userId, fileIds]).toEqual([null, [FILE.id]]);
    expect(saved).toMatchObject({
      formVersionId: VERSION, total: '800.00', customerName: 'Asha Nair', phone: '+919876543211',
      email: 'asha@example.com', deliveryCountryId: INDIA, deliveryStateId: KERALA,
      deliveryAddress: 'MG Road 1\nKochi 682001',
    });
    // The language was hidden, because no translation is needed.
    expect(saved.formAnswers.map(({ fieldId }) => fieldId)).toEqual([NAME, PHONE, NEEDS, SCAN, ADDRESS, AGREE]);
    expect(saved.formAnswers[2]).toMatchObject({ value: NO, text: 'No', code: 'no', step: 'You' });
    expect(saved.formAnswers[3].value).toEqual([{ id: FILE.id, name: 'degree.pdf', size: 9 }]);
    expect(saved.formAnswers[4].text).toBe('MG Road 1\nKochi 682001\nKerala\nIndia');
  });

  it.each([
    ['what is missing', {}, [NAME, PHONE, NEEDS, SCAN, AGREE]],
    ['a field that became visible', { ...ANSWERS, [NEEDS]: YES }, [LANGUAGE]],
    ['an option that is not offered', { ...ANSWERS, [DELIVERY]: guid(76) }, [DELIVERY]],
    ['a number that does not exist', { ...ANSWERS, [PHONE]: '+91 12345678' }, [PHONE]],
    ['an unknown file', { ...ANSWERS, [SCAN]: [guid(77)] }, [SCAN]],
    ['a consent that is not one', { ...ANSWERS, [AGREE]: 'no' }, [AGREE]],
    ['an address in two countries',
      { ...ANSWERS, [ADDRESS]: { line1: 'x', city: 'y', countryId: UAE, stateId: KERALA } }, [`${ADDRESS}.stateId`]],
  ])('refuses %s', async (name, answers, expected) => {
    const response = await submit(answers);
    expect(response.status).toBe(422);
    expect(problems(response)).toEqual(expected);
    expect(applications.createApplication).not.toHaveBeenCalled();
  });

  it('keeps a charged option that was chosen for the quote, and nothing else', async () => {
    const answers = [{ fieldId: guid(60), type: 'SELECT', label: 'Delivery', value: COURIER, text: 'Courier', isPriced: true }];
    applications.findQuote.mockResolvedValue({ ...QUOTE, answers });
    applications.findEnquiry.mockResolvedValue({ ...QUOTE, answers });
    const { body } = await open();
    expect(body.form.steps[1].fields.find(({ id }) => id === DELIVERY)).toMatchObject({ isFixed: true, defaultValue: COURIER });
    expect((await submit({ ...ANSWERS, [DELIVERY]: PICKUP })).status).toBe(201);
    const [saved] = applications.createApplication.mock.calls[0];
    expect(saved.formAnswers.find(({ fieldId }) => fieldId === DELIVERY).text).toBe('Courier');
    expect(saved.total).toBe('800.00');
  });

  it('asks only the steps that are turned on for the service', async () => {
    const steps = [STEPS[0], { ...STEPS[1], serviceIds: [guid(75)] }];
    forms.findVersion.mockResolvedValue(version({ steps }));
    expect((await open()).body.form.steps.map(({ id }) => id)).toEqual([STEP]);
    forms.findVersion.mockResolvedValue(version({ steps: [STEPS[0], { ...STEPS[1], isEnabled: false }] }));
    expect((await open()).body.form.steps.map(({ id }) => id)).toEqual([STEP]);
    // Saved before steps had these settings.
    const { isEnabled, serviceIds, ...old } = STEPS[1];
    forms.findVersion.mockResolvedValue(version({ steps: [old] }));
    expect((await open()).body.form.steps.map(({ id }) => id)).toEqual([STEP2]);
    expect([isEnabled, serviceIds]).toEqual([true, []]);
  });

  it('accepts the earlier version for a day, and no other form', async () => {
    const OLD = guid(80);
    expect((await submit(ANSWERS, OLD)).status).toBe(201);
    expect(applications.createApplication.mock.calls[0][0].formVersionId).toBe(OLD);

    const day = 25 * 60 * 60 * 1000;
    forms.findVersion.mockImplementation(async (id) => version({ id, createdAt: new Date(Date.now() - day) }));
    expect((await submit(ANSWERS, OLD)).body.code).toBe('FORM_CHANGED');
    forms.findVersion.mockImplementation(async (id) => version({ id, templateId: id === OLD ? guid(1) : FORM }));
    expect((await submit(ANSWERS, OLD)).body.code).toBe('FORM_CHANGED');
  });

  it('keeps files private and checks their contents', async () => {
    const upload = (content, name, fieldId = SCAN) =>
      request(app).post(`${API}/quotes/files`).field('token', TOKEN).field('formVersionId', VERSION)
        .field('fieldId', fieldId).attach('file', Buffer.from(content), name);
    const { status, body } = await upload('%PDF-1.7 x', 'प्रमाण ../x.pdf');
    expect(status).toBe(201);
    expect(body.file).toMatchObject({ enquiryId: ENQUIRY, fieldId: SCAN, name: 'x.pdf' });
    const directory = `${storage}/private/applications`;
    expect(readFileSync(`${directory}/${body.file.storedName}`, 'utf8')).toBe('%PDF-1.7 x');

    expect((await upload('<script>', 'x.pdf')).status).toBe(415);
    expect((await upload('%PDF-1.7 x', 'x.pdf', NAME)).status).toBe(404);
    expect((await upload(`%PDF-${'x'.repeat(1024 * 1024)}`, 'x.pdf')).status).toBe(413);
    applications.findQuote.mockResolvedValue(null);
    expect((await upload('%PDF-1.7 x', 'x.pdf')).status).toBe(404);
    expect(readdirSync(directory)).toHaveLength(1);

    forms.findUnusedFiles.mockResolvedValue([{ id: 'f', storedName: body.file.storedName }]);
    forms.deleteUnusedFile.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await deleteUnusedFiles();
    expect(readdirSync(directory)).toHaveLength(1); // It was sent just now.
    await deleteUnusedFiles();
    expect(readdirSync(directory)).toHaveLength(0);
  });
});

describe('the application of a customer', () => {
  const post = (path, body) => request(app).post(`${API}/quotes/${path}`).send({ token: TOKEN, ...body });
  const draft = (body) => post('draft', { formVersionId: VERSION, answers: ANSWERS, ...body });
  const submit = (body) => post('submit', { formVersionId: VERSION, answers: ANSWERS, ...body });
  const RULE = {
    id: 'general', name: 'Rule', serviceId: SERVICE, countryId: null, originCountryId: null, stateId: null,
    processingOptionId: null, mode: 'FIXED', currency: 'INR', quantityMin: 1, quantityMax: null, startsOn: null,
    endsOn: null, discounts: [], taxes: [], isPublished: true, isActive: true, createdAt: new Date('2026-01-01'),
    charges: [{ type: 'SERVICE', name: '', amount: '1000.00', per: 'APPLICATION', isTaxable: false }],
  };
  const PRICED = { ...LISTS[2], name: 'Delivery', options: LISTS[2].options.map((item) => ({
    ...item, extraFeePer: 'APPLICATION', currency: 'INR', isActive: true, archivedAt: null, optionListId: DELIVERIES,
    optionList: { name: 'Delivery', isActive: true },
  })) };

  beforeEach(() => {
    forms.saveCustomerDraft.mockResolvedValue(new Date());
    repository.findMatchingPrices.mockResolvedValue([RULE]);
    repository.findActiveFields.mockResolvedValue([]);
    repository.findChosenOptions?.mockResolvedValue(PRICED.options.slice(0, 1));
    applications.updateOpenQuote.mockResolvedValue(true);
  });

  it('is kept as a draft, complete or not, and each step is checked on the way', async () => {
    const half = await draft({ answers: { [NAME]: 'As' }, stepId: STEP });
    expect(half.status).toBe(200);
    expect(half.body.quote).toEqual(QUOTE.quote);
    expect(forms.saveCustomerDraft).toHaveBeenCalledWith(ENQUIRY, {
      formVersionId: VERSION, answers: { [NAME]: 'As' }, stepId: STEP, order: null,
    });
    const next = await draft({ answers: { [NAME]: 'As' }, checkStepId: STEP });
    expect([next.status, problems(next)]).toEqual([422, [PHONE, NEEDS]]);
    expect(forms.saveCustomerDraft).toHaveBeenCalledTimes(2);
    expect((await draft({ checkStepId: STEP })).status).toBe(200);
  });

  it('is not kept without the secret link, or after it was sent', async () => {
    forms.saveCustomerDraft.mockResolvedValue(null);
    expect((await draft()).body.code).toBe('CONVERTED');
    applications.findQuote.mockResolvedValue(null);
    expect((await draft()).status).toBe(404);
    expect((await draft({ token: 'short' })).status).toBe(422);
  });

  it('continues where it was left, also in a changed form', async () => {
    const saved = { formVersionId: VERSION, stepId: STEP2, answers: { [NAME]: 'Half', [SCAN]: [FILE.id] }, order: null };
    applications.findQuote.mockResolvedValue({ ...QUOTE, draft: saved });
    forms.findEnquiryFiles.mockResolvedValue([{ id: FILE.id, name: FILE.name, size: 9 }]);
    const { body } = await post('open');
    expect(body.draft).toEqual({ stepId: STEP2, answers: saved.answers, order: null });
    expect(body.files).toEqual([{ id: FILE.id, name: FILE.name, size: 9 }]);
    expect(body.order).toMatchObject({ service: 'degree', choices: { countryId: UAE, documentCount: '1', cityId: '' } });

    const copy = STEPS.map((step) => ({ ...step, fields: step.fields.map((item) => ({ ...item, id: item.id.replace(/^0/, '9') })) }));
    forms.findVersion.mockImplementation(async (id) => version(id === VERSION ? {} : { id, steps: copy }));
    forms.findAssignedForms.mockResolvedValue([assigned({ template: { publishedVersionId: guid(83) } })]);
    const { answers } = (await post('open')).body.draft;
    expect(answers[NAME.replace(/^0/, '9')]).toBe('Half');
    expect(answers).not.toHaveProperty(SCAN.replace(/^0/, '9'));
  });

  it('can change the choices, which changes the price', async () => {
    const choices = { service: 'degree', countryId: UAE, stateId: KERALA, answers: {} };
    repository.findActiveChoices.mockResolvedValue({
      countries: [{ id: UAE, name: 'UAE' }, { id: INDIA, name: 'India' }],
      states: [{ id: KERALA, name: 'Kerala', countryId: INDIA }], cities: [], visaCategories: [], translationOptions: [],
    });
    const { status } = await post('choices', { ...choices, documentCount: 3 });
    expect(status).toBe(200);
    expect(applications.updateOpenQuote.mock.calls[0]).toMatchObject([ENQUIRY, { documentCount: 3, total: '1000.00' }, []]);
    // The same choices keep the price of the quote.
    await post('choices', { ...choices, documentCount: 1 });
    expect(applications.updateOpenQuote.mock.calls[1]).toEqual([ENQUIRY, {}, []]);
    applications.updateOpenQuote.mockResolvedValue(false);
    expect((await post('choices', { ...choices, documentCount: 3 })).body.code).toBe('CONVERTED');
  });

  it('is sent only at the price the customer saw', async () => {
    const wrong = await submit({ total: '700.00' });
    expect([wrong.status, wrong.body.code]).toEqual([409, 'PRICE_CHANGED']);
    expect(applications.createApplication).not.toHaveBeenCalled();
    expect((await submit({ total: '800.00' })).status).toBe(201);
  });

  it('tells the customer and the team when these emails are on, once', async () => {
    repository.findActiveNotification.mockImplementation(async (event) => ({
      subject: `${event} {{reference}}`, body: '{{name}} {{phone}}', recipient: 'team@example.com',
    }));
    expect((await submit()).body.isEmailed).toBe(true);
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(2));
    expect(sendEmail.mock.calls.map(([mail]) => [mail.to, mail.subject])).toEqual([
      ['asha@example.com', 'APPLICATION_CREATED GWL-000042'], ['team@example.com', 'APPLICATION_TEAM GWL-000042'],
    ]);
    applications.findQuote.mockResolvedValue({ ...QUOTE, application: { number: 42 } });
    await submit();
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('is saved once, however often it is sent', async () => {
    applications.createApplication.mockRejectedValue(new AppError(409, 'CONVERTED', 'Sent already'));
    applications.findQuote
      .mockResolvedValueOnce(QUOTE)
      .mockResolvedValue({ ...QUOTE, application: { number: 42 } });
    const race = await submit();
    expect([race.status, race.body.reference]).toEqual([201, 'GWL-000042']);
    const again = await submit();
    expect(again.body).toEqual({ success: true, reference: 'GWL-000042', isEmailed: false });
    expect(applications.createApplication).toHaveBeenCalledTimes(1);
  });
});

describe('staff', () => {
  const SAVED = [
    { fieldId: NAME, key: 'f_21', type: 'TEXT', label: 'Old label', value: 'Asha', saveAs: 'NAME' },
    { fieldId: PHONE, type: 'PHONE', label: 'Phone', value: '+919876543210', saveAs: 'PHONE' },
    { fieldId: NEEDS, type: 'RADIO', label: 'Needs', value: guid(70), text: 'Removed option', code: 'old' },
    { fieldId: SCAN, type: 'DOCUMENT', label: 'Scan', value: [{ id: FILE.id, name: FILE.name, size: 9 }], text: FILE.name },
    { fieldId: AGREE, type: 'CONSENT', label: 'I agree', value: true, text: 'Yes' },
  ];
  const APPLICATION = {
    ...QUOTE, id: guid(90), number: 1, customerName: 'Changed by staff', formVersionId: VERSION, formAnswers: SAVED, archivedAt: null,
  };
  const FORM_URL = `${ADMIN}/applications/${APPLICATION.id}/form`;

  it('changes one answer and keeps the others exactly as they were', async () => {
    applications.findApplication.mockResolvedValue(APPLICATION);
    const { body } = await request(app).get(FORM_URL);
    expect(body.form.values).toMatchObject({ [SCAN]: [FILE.id], [NEEDS]: guid(70) });
    const answers = { ...body.form.values, [PHONE]: '+91 98765 43211' };
    const { status } = await request(app).put(FORM_URL).send({ formVersionId: VERSION, answers });
    expect(status).toBe(200);
    const [, data, fileIds] = forms.saveApplicationForm.mock.calls[0];
    expect(data.formAnswers.filter(({ fieldId }) => fieldId !== PHONE)).toEqual(SAVED.filter(({ fieldId }) => fieldId !== PHONE));
    expect(data.phone).toBe('+919876543211');
    expect(data).not.toHaveProperty('customerName');
    expect(fileIds).toEqual([FILE.id]);
    const other = await request(app).put(FORM_URL).send({ formVersionId: guid(80), answers });
    expect(other.status).toBe(404);
  });

  it('only staff can download files, and only through their application', async () => {
    const url = `${ADMIN}/applications/${APPLICATION.id}/files/${FILE.id}`;
    forms.findApplicationFile.mockResolvedValue(null);
    expect((await request(app).get(url)).status).toBe(404);
    expect(forms.findApplicationFile).toHaveBeenCalledWith(APPLICATION.id, FILE.id);
    as(null);
    expect((await request(app).get(url)).status).toBe(401);
  });
});
