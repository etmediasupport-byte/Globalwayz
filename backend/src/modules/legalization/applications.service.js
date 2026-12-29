import { AppError } from '../../utils/AppError.js';
import * as repository from './applications.repository.js';
import { checkAnswers } from './applications.validation.js';
import { notify } from './legalization.notifications.js';
import { checkDelivery, completeOrigin } from './legalization.places.js';
import { calculateQuote } from './legalization.pricing.js';
import {
  findPublicService,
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
const PRICE_INPUTS = [
  'serviceId',
  'countryId',
  'originCountryId',
  'stateId',
  'cityId',
  'visaCategoryId',
  'processingTimeId',
  'translationOptionId',
  'translationPages',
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
    ...(q && { OR: ['name', 'email', 'phone'].map((key) => ({ [key]: { contains: q } })) }),
  };
  return toPage(await repository.listEnquiries({ where, ...window(page) }), page);
}

export async function submitEnquiry({ website, service: slug, ...input }) {
  if (website) return; // Spam. The sender gets the normal answer and nothing is saved.

  const data = await completeOrigin(input);
  const serviceId = slug ? (await findPublicService(slug)).id : null;
  const enquiry = await repository.createEnquiry({ ...data, serviceId });
  const values = { ...data, service: enquiry.service?.name ?? 'Not chosen' };
  // Not awaited: a slow mail server must not delay the customer.
  notify('ENQUIRY_TEAM', data.email, values);
  notify('ENQUIRY_CUSTOMER', data.email, values);
}

async function findOpenEnquiry(id) {
  const enquiry = await repository.findEnquiry(id);
  if (!enquiry) throw notFound();
  if (enquiry.application) {
    throw new AppError(409, 'CONVERTED', 'This enquiry already has an application');
  }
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

const invalid = (details) =>
  new AppError(422, 'VALIDATION_ERROR', 'Validation failed', details);

async function priceFor(input) {
  const quote = await calculateQuote(input.serviceId, input);
  if (!quote.isOffered) {
    throw invalid([
      { field: 'body.serviceId', message: 'This service is not offered for these choices' },
    ]);
  }
  if (input.processingTimeId && quote.processingTimeId !== input.processingTimeId) {
    throw invalid([
      { field: 'body.processingTimeId', message: 'This speed is not available for these choices' },
    ]);
  }
  return { quote, total: quote.total };
}

async function validAnswers(input) {
  const fields = await getFormFields(input.serviceId, input);
  const { saved, problems } = checkAnswers(fields, input.answers);
  if (problems.length > 0) throw invalid(problems);
  return { fields, saved };
}

const emailValues = (application, note = '') => ({
  name: application.customerName,
  reference: toReference(application.number),
  service: application.service.name,
  status: STATUS_NAMES[application.status],
  note,
});

async function withPlaces(input) {
  await checkDelivery(input);
  return completeOrigin(input);
}

export async function createApplication(values, userId) {
  const input = await withPlaces(values);
  if (input.enquiryId) await findOpenEnquiry(input.enquiryId);
  const { saved } = await validAnswers(input);
  const application = await repository.createApplication(
    { ...input, answers: saved, ...(await priceFor(input)) },
    userId,
  );
  notify('APPLICATION_CREATED', application.email, emailValues(application));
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
  const input = await withPlaces(values);
  const { fields, saved } = await validAnswers(input);
  // Keep answers to questions that have since been removed from the form.
  const asked = new Set(fields.map((field) => field.id));
  const older = current.answers.filter(({ fieldId }) => !asked.has(fieldId));

  // The agreed price stays the same unless something that affects it was changed.
  const isRepriced = PRICE_INPUTS.some((key) => current[key] !== input[key]);
  const application = await repository.updateApplication(id, {
    ...input,
    enquiryId: current.enquiryId, // Set once, when the application is created.
    answers: [...saved, ...older],
    ...(isRepriced && (await priceFor(input))),
  });
  return withReference(application);
}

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
