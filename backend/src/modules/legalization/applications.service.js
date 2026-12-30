import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../../utils/AppError.js';
import * as repository from './applications.repository.js';
import { checkAnswers } from './applications.validation.js';
import {
  applicationDetails,
  checkForm,
  fileIdsIn,
  pricedOptionIds,
  prepareForm,
} from './forms.answers.js';
import { findDownload, saveFile } from './forms.files.js';
import { findPublishedForm, findSubmittedForm } from './forms.published.js';
import { findVersion, saveApplicationForm } from './forms.repository.js';
import { isFile } from './forms.rules.js';
import { notify } from './legalization.notifications.js';
import { checkDelivery, completeOrigin } from './legalization.places.js';
import { priceService } from './legalization.pricing.js';
import {
  findPublicService,
  getCalculatorFields,
  getFormFields,
  notFound,
  PAGE_SIZE,
  toPage,
} from './legalization.service.js';

const REFERENCE_PREFIX = 'GWL-';
const STATUS_NAMES = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
// A change to any of these means the price must be worked out again.
export const PRICE_INPUTS = [
  'serviceId',
  'countryId',
  'originCountryId',
  'stateId',
  'cityId',
  'visaCategoryId',
  'processingOptionId',
  'translationOptionId',
  'translationPages',
  'documentCount',
];

export const toReference = (number) => `${REFERENCE_PREFIX}${String(number).padStart(6, '0')}`;

/** Accepts "GWL-000042", "gwl-42" or "42". */
export function parseReference(text) {
  const match = /^(?:gwl-?)?0*(\d{1,9})$/i.exec(text);
  return match ? Number(match[1]) : null;
}

const withReference = (application) => ({
  ...application,
  reference: toReference(application.number),
});

const listFilter = ({ status, parentId }) => ({
  archivedAt: status === 'archived' ? { not: null } : null,
  ...(status && status !== 'archived' && { status }),
  ...(parentId && { serviceId: parentId }),
});
const window = (page) => ({ skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });

// --- Enquiries ---

export async function listEnquiries(query) {
  const { q, page } = query;
  const where = {
    ...listFilter(query),
    ...(q && {
      OR: ['name', 'email', 'phone', 'reference'].map((key) => ({ [key]: { contains: q } })),
    }),
  };
  return toPage(await repository.listEnquiries({ where, ...window(page) }), page);
}

export const invalid = (details) =>
  new AppError(422, 'VALIDATION_ERROR', 'Validation failed', details);

/**
 * The price fields to save with an application or a quote. input.answers and input.formAnswers: as
 * they are saved.
 */
export async function priceFor(input) {
  const { quote, snapshot } = await priceService(input.serviceId, {
    ...input,
    optionIds: [
      ...new Set([...chosenOptionIds(input.answers), ...pricedOptionIds(input.formAnswers)]),
    ],
  });
  if (!quote.isOffered) {
    throw invalid([
      { field: 'body.serviceId', message: 'This service is not offered for these choices' },
    ]);
  }
  if (input.processingOptionId && quote.processingOptionId !== input.processingOptionId) {
    throw invalid([
      {
        field: 'body.processingOptionId',
        message: 'This speed is not available for these choices',
      },
    ]);
  }
  return {
    // The speed that was priced, also when none was chosen.
    processingOptionId: quote.processingOptionId,
    quote,
    pricingSnapshot: snapshot,
    total: quote.total,
    currency: quote.currency ?? null,
  };
}

export const priceText = ({ quote, total }) => {
  if (!quote) return '';
  return total === null ? 'To be confirmed' : `${quote.currency} ${quote.total}`;
};

/** Saves a question. */
export async function submitEnquiry({ website, service: slug, ...input }) {
  if (website) return; // Spam. The sender gets the normal answer and nothing is saved.

  const serviceId = slug ? (await findPublicService(slug)).id : null;
  const data = { ...(await completeOrigin(input)), serviceId };
  const enquiry = await repository.createEnquiry(data);
  const values = {
    ...data,
    service: enquiry.service?.name ?? 'Not chosen',
    documents: data.documentCount,
  };
  // Not awaited: a slow mail server must not delay the customer.
  notify('ENQUIRY_TEAM', data.email, values);
  notify('ENQUIRY_CUSTOMER', data.email, values);
}

export const alreadyConverted = () =>
  new AppError(409, 'CONVERTED', 'This enquiry already has an application');

async function findOpenEnquiry(id) {
  const enquiry = await repository.findEnquiry(id);
  if (!enquiry) throw notFound();
  if (enquiry.application) throw alreadyConverted();
  return enquiry;
}

export async function setEnquiryStatus(id, status) {
  await findOpenEnquiry(id);
  return repository.updateEnquiry(id, { status });
}

const archivedData = (isArchived) => ({ archivedAt: isArchived ? new Date() : null });

export const setEnquiryArchived = (id, isArchived) =>
  repository.updateEnquiry(id, archivedData(isArchived));

// --- Applications ---

export async function listApplications(query) {
  const { q, page } = query;
  const number = parseReference(q);
  const where = {
    ...listFilter(query),
    ...(q && {
      OR: [
        ...['customerName', 'email', 'phone'].map((key) => ({ [key]: { contains: q } })),
        ...(number ? [{ number }] : []),
      ],
    }),
  };
  const result = toPage(await repository.listApplications({ where, ...window(page) }), page);
  return { ...result, items: result.items.map(withReference) };
}

export async function getApplication(id) {
  const application = await repository.findApplication(id);
  if (!application) throw notFound();
  return withReference(application);
}

const optionsIn = (answers) => (answers ?? []).filter(({ type }) => type === 'SELECT');
export const chosenOptionIds = (answers) => optionsIn(answers).map(({ value }) => value);

/** Whether every option that costs extra in one list of answers was also chosen in the other. */
function hasPricedOptionsOf(answers, others) {
  const chosen = new Set(chosenOptionIds(others));
  return optionsIn(answers).every(({ isPriced, value }) => !isPriced || chosen.has(value));
}

/** Whether a form has options that cost extra and are not part of the quote. */
export function hasExtras(formAnswers, quotedAnswers) {
  const quoted = chosenOptionIds(quotedAnswers);
  return pricedOptionIds(formAnswers).some((id) => !quoted.includes(id));
}

/** Compares everything that affects the price. answers: as they are saved. */
export const hasSameChoices = (saved, input) =>
  PRICE_INPUTS.every((key) => (saved[key] ?? null) === (input[key] ?? null)) &&
  hasPricedOptionsOf(saved.answers, input.answers) &&
  hasPricedOptionsOf(input.answers, saved.answers);

const LABELS = {
  visaCategory: 'visaCategoryId',
  processingOption: 'processingOptionId',
  translationOption: 'translationOptionId',
};

/** The names of the chosen options. A choice that did not change keeps the name it had. */
export async function labelsFor(input, previous) {
  const current = await repository.findLabels(input);
  return Object.fromEntries(
    Object.entries(LABELS).map(([key, column]) => [
      key,
      (previous && previous[column] === input[column] && previous.labels?.[key]) ||
        (current?.[key] ?? null),
    ]),
  );
}

/** The price a customer was given in a request for a quote stays valid for its application. */
const quotedPrice = ({ quote, pricingSnapshot, total, currency }) => ({
  quote,
  pricingSnapshot,
  total,
  currency,
});

/**
 * Checks the answers and returns them as they are saved. Answers saved before, to questions that are
 * no longer asked, are kept.
 * hasFixedPrice: also leaves out new questions that could change the price.
 * hasForm: a form template replaces the questions, except those of the quote calculator.
 */
async function validAnswers(input, previous, { hasFixedPrice = false, hasForm = false } = {}) {
  const before = previous ?? [];
  const isAnswered = (id) => before.some(({ fieldId }) => fieldId === id);
  const getFields = hasForm ? getCalculatorFields : getFormFields;
  const fields = (await getFields(input.serviceId, input)).filter(
    ({ id, isPriced }) => !hasFixedPrice || !isPriced || isAnswered(id),
  );
  const { saved, problems } = checkAnswers(fields, input.answers, before);
  if (problems.length > 0) throw invalid(problems);
  const asked = new Set(fields.map(({ id }) => id));
  return [...saved, ...before.filter(({ fieldId }) => !asked.has(fieldId))];
}

const emailValues = (application, note = '') => ({
  name: application.customerName,
  email: application.email,
  phone: application.phone,
  reference: toReference(application.number),
  service: application.service.name,
  documents: application.documentCount,
  price: priceText(application),
  status: STATUS_NAMES[application.status],
  note,
});

async function withPlaces(input) {
  await checkDelivery(input);
  return completeOrigin(input);
}

/**
 * Without userId the customer sent it from the website, for the price of their quote.
 * form: { formVersionId, formAnswers, fileIds }, when they filled in a form template. expectedTotal is
 * the price they agreed to.
 */
export async function createApplication(
  values,
  userId = null,
  { fileIds = [], expectedTotal, ...form } = {},
) {
  const placed = await withPlaces(values);
  const enquiry = placed.enquiryId ? await findOpenEnquiry(placed.enquiryId) : null;
  // With a form template, the other questions were answered for the quote and checked then.
  const answers = form.formVersionId
    ? (enquiry.answers ?? [])
    : await validAnswers(placed, enquiry?.answers, { hasFixedPrice: !userId });
  const input = { ...placed, answers };
  const hasQuote = Boolean(form.formVersionId ? enquiry?.quote : enquiry?.total);
  const isQuoted = hasQuote &&
    !hasExtras(form.formAnswers, input.answers) &&
    hasSameChoices(enquiry, input);
  const price = isQuoted ? quotedPrice(enquiry) : await priceFor({ ...input, ...form });
  if (expectedTotal !== undefined && (price.quote.total ?? null) !== expectedTotal) {
    throw new AppError(409, 'PRICE_CHANGED', 'The price has changed. Check it and send again.');
  }
  const data = { ...input, ...price, ...form };
  const labels = await labelsFor(data, enquiry);
  const application = await repository
    .createApplication({ ...data, labels }, userId, fileIds)
    .catch((error) => {
      // Sent twice at the same moment.
      if (enquiry && error.code === 'P2002') throw alreadyConverted();
      throw error;
    });
  notify('APPLICATION_CREATED', application.email, emailValues(application));
  if (!userId) notify('APPLICATION_TEAM', application.email, emailValues(application));
  return withReference(application);
}

async function findEditableApplication(id) {
  const application = await getApplication(id);
  if (application.archivedAt) {
    throw new AppError(409, 'ARCHIVED', 'Restore this from the archive before changing it');
  }
  return application;
}

export async function updateApplication(id, values) {
  const current = await findEditableApplication(id);
  const placed = await withPlaces(values);
  const input = {
    ...placed,
    answers: await validAnswers(placed, current.answers, {
      hasForm: Boolean(current.formVersionId),
    }),
  };

  // The agreed price stays the same unless something that affects it was changed.
  const data = {
    ...input,
    enquiryId: current.enquiryId, // Set once, when the application is created.
    ...(!hasSameChoices(current, input) &&
      (await priceFor({ ...input, formAnswers: current.formAnswers }))),
  };
  const application = await repository.updateApplication(id, {
    ...data,
    labels: await labelsFor(data, current),
  });
  return withReference(application);
}

// --- The form template of an application ---

/** The exact form that was filled in, or the one to use now. Null when no form is used here. */
export async function getApplicationForm(id) {
  const application = await getApplication(id);
  const version = application.formVersionId
    ? await findVersion(application.formVersionId)
    : await findPublishedForm(application);
  return version && prepareApplicationForm(version, application);
}

const prepareApplicationForm = (version, application) =>
  prepareForm(version, {
    choices: application,
    quoted: application.answers,
    known: { NAME: application.customerName, EMAIL: application.email, PHONE: application.phone },
    saved: application.formAnswers ?? [],
    isStaff: true,
  });

/** An application keeps the version it was made with. */
async function findVersionFor(application, versionId) {
  if (!application.formVersionId) return findSubmittedForm(versionId, application);
  if (application.formVersionId !== versionId) throw notFound();
  return findVersion(versionId);
}

export async function uploadApplicationFile(id, { formVersionId, fieldId }, file) {
  const application = await findEditableApplication(id);
  const { steps } = await findVersionFor(application, formVersionId);
  const field = steps.flatMap(({ fields }) => fields).find((item) => item.id === fieldId);
  if (!field || !isFile(field)) throw notFound();
  return saveFile(file, field, { applicationId: id });
}

export async function saveForm(id, { formVersionId, answers }) {
  const application = await findEditableApplication(id);
  const version = await findVersionFor(application, formVersionId);
  const previous = application.formAnswers ?? [];
  const form = await prepareApplicationForm(version, application);
  const { saved, problems } = await checkForm(form, answers, {
    previous,
    owners: [{ applicationId: id }],
  });
  if (problems.length > 0) throw invalid(problems);
  const hasSamePrice = isDeepStrictEqual(
    pricedOptionIds(saved).toSorted(),
    pricedOptionIds(previous).toSorted(),
  );
  await saveApplicationForm(
    id,
    {
      formVersionId,
      formAnswers: saved,
      ...applicationDetails(saved, previous),
      ...(!hasSamePrice && (await priceFor({ ...application, formAnswers: saved }))),
    },
    fileIdsIn(saved),
  );
  return getApplication(id);
}

export const getApplicationFile = findDownload;

export async function addEvent(id, { status, note }, userId) {
  await findEditableApplication(id);
  await repository.addApplicationEvent(id, { status, note, createdById: userId });
  const application = await getApplication(id);
  notify('APPLICATION_UPDATED', application.email, emailValues(application, note ?? ''));
  return application;
}

export async function setApplicationArchived(id, isArchived) {
  return withReference(await repository.updateApplication(id, archivedData(isArchived)));
}
