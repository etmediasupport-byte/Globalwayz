import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { listApplications, listEnquiries } from './applications.repository.js';
import { withReference } from './applications.service.js';
import * as repository from './cases.repository.js';
import { automaticStatus, getCase, statusEvent } from './cases.service.js';
import { customerOf, emailValues } from './cases.texts.js';
import { saveFile } from './forms.files.js';
import { notify } from './legalization.notifications.js';
import { notFound } from './legalization.service.js';
import { canContinue, createQuoteLink } from './quotes.service.js';

/*
 * What customers see of their enquiries and applications. emails: the addresses that are proven to
 * be theirs (see auth/customers.js). Knowing a reference or an id is never enough. Only what is
 * listed here is sent: no notes, no names of staff and no internal details.
 */

const MOST = 100;
const FILE_TYPES = ['PDF', 'JPG', 'PNG', 'WEBP', 'DOCX'];
const UPLOAD_RULES = { fileTypes: FILE_TYPES, maxSizeMb: env.MAX_UPLOAD_MB };

const nameOf = (item) => item?.name ?? null;
const toStatus = ({ name, description, stage }) => ({ name, description, stage });

const toSummary = (kind, row) => ({
  kind,
  id: row.id,
  reference: row.reference,
  isQuote: row.kind === 'QUOTE',
  service: nameOf(row.service),
  country: nameOf(row.country),
  status: toStatus(row.status),
  total: row.total,
  currency: row.currency,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/** Everything that belongs to the customer. An enquiry that became an application is not repeated. */
export async function listOwn(emails) {
  if (emails.length === 0) return [];
  const own = { where: { email: { in: emails }, archivedAt: null }, skip: 0, take: MOST };
  const [applications, enquiries] = await Promise.all([
    listApplications(own),
    listEnquiries({ ...own, where: { ...own.where, application: { is: null } } }),
  ]);
  return [
    ...applications.items.map((row) => toSummary('application', withReference(row))),
    ...enquiries.items.map((row) => toSummary('enquiry', row)),
  ].sort((a, b) => b.createdAt - a.createdAt);
}

async function findOwn(kind, id, emails) {
  const row = await getCase(kind, id);
  // The same answer as for something that does not exist.
  if (row.archivedAt || !emails.includes(row.email.toLowerCase())) throw notFound();
  return row;
}

const toPrice = (quote) => quote && { total: quote.total ?? null, currency: quote.currency ?? null };

const toEvent = ({ id, type, actor, statusName, note, details, createdAt }) => ({
  id,
  type,
  isByYou: actor === 'CUSTOMER',
  status: statusName,
  note,
  createdAt,
  ...(type === 'QUOTE_REVISED' && {
    before: toPrice(details.before),
    after: toPrice(details.after),
  }),
  ...(type === 'DOCUMENTS_REQUESTED' && { names: details.names }),
  ...(['DOCUMENT_RECEIVED', 'DOCUMENT_CHECKED'].includes(type) && {
    document: details.name,
    file: details.file,
    result: details.result,
  }),
});

function toQuote(quote) {
  if (!quote?.total) return null;
  const { currency, lines, discounts, taxes, subtotal, total } = quote;
  return { currency, lines, discounts, taxes, subtotal, total };
}

const toRequest = ({ id, name, note, status, problem, files }) => ({
  id,
  name,
  note,
  status,
  problem,
  files: files.map((file) => ({ id: file.id, name: file.name })),
});

const toDetails = (kind, row) => ({
  ...toSummary(kind, row),
  customer: customerOf(row),
  message: row.message || row.enquiry?.message || null,
  city: row.city && { name: row.city.name },
  state: row.state && { name: row.state.name },
  originCountry: row.originCountry && { name: row.originCountry.name },
  visaCategory: nameOf(row.visaCategory),
  processingOption: nameOf(row.processingOption),
  translationOption: nameOf(row.translationOption),
  translationPages: row.translationPages,
  documentCount: row.documentCount,
  deliverTo: [row.deliveryAddress, nameOf(row.deliveryState), nameOf(row.deliveryCountry)]
    .filter(Boolean)
    .join('\n'),
  quote: toQuote(row.quote),
  canContinue: kind === 'enquiry' && canContinue(row),
  expiresAt: kind === 'enquiry' ? row.tokenExpiresAt : null,
  canWrite: row.status.stage !== 'CLOSED' && !row.application,
  requests: (row.requests ?? []).filter(({ status }) => status !== 'CANCELLED').map(toRequest),
  files: (row.files ?? []).map(({ id, name }) => ({ id, name })),
  events: row.events.filter(({ isShared }) => isShared).map(toEvent),
  uploadRules: UPLOAD_RULES,
});

export const openOwn = async (kind, id, emails) => toDetails(kind, await findOwn(kind, id, emails));

const closed = () => new AppError(409, 'CLOSED', 'This is closed. Please contact us.');

/** The team is told once, until someone reacts. */
function tellTeam(row, news) {
  if (!row.hasCustomerNews) notify('CUSTOMER_NEWS', row.email, emailValues(row, { news }));
}

export async function writeMessage(kind, id, { text }, emails) {
  const row = await findOwn(kind, id, emails);
  if (row.status.stage === 'CLOSED' || row.application) throw closed();
  await repository.updateCase(kind, id, {
    data: { hasCustomerNews: true },
    events: [{ type: 'MESSAGE', actor: 'CUSTOMER', note: text, isShared: true }],
  });
  tellTeam(row, text);
  return openOwn(kind, id, emails);
}

const CAN_UPLOAD = ['OPEN', 'SENT'];

export async function uploadDocument(id, requestId, file, emails) {
  const row = await findOwn('application', id, emails);
  const request = row.requests.find((item) => item.id === requestId);
  if (!request) throw notFound();
  if (!CAN_UPLOAD.includes(request.status)) {
    throw new AppError(409, 'REQUEST_CLOSED', 'We do not need this document any more');
  }
  const saved = await saveFile(
    file,
    { id: null, ...UPLOAD_RULES },
    { applicationId: id },
    { requestId, isAttached: true },
  );
  const others = row.requests.some((item) => item.id !== requestId && item.status === 'OPEN');
  const isComplete = row.status.key === 'DOCUMENTS_AWAITED' && !others;
  const received = isComplete ? await automaticStatus(row, 'DOCUMENTS_RECEIVED') : null;
  await repository.updateRequest(
    id,
    requestId,
    CAN_UPLOAD,
    { status: 'SENT', problem: null },
    {
      data: { hasCustomerNews: true, ...(received && { statusId: received.id }) },
      events: [
        {
          type: 'DOCUMENT_RECEIVED',
          actor: 'CUSTOMER',
          details: { name: request.name, file: saved.name },
          isShared: true,
        },
        ...(received ? [statusEvent(received, { actor: 'SYSTEM' })] : []),
      ],
    },
  );
  tellTeam(row, `${request.name}: ${saved.name}`);
  return openOwn('application', id, emails);
}

/** The secret with which the customer goes on with a quote. */
export const continueQuote = async (id, emails) =>
  createQuoteLink(await findOwn('enquiry', id, emails));
