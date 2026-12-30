import { AppError } from '../../utils/AppError.js';
import { findEnquiryDetails } from './applications.repository.js';
import {
  alreadyConverted,
  findEditableApplication,
  getApplication,
  invalid,
} from './applications.service.js';
import * as repository from './cases.repository.js';
import { emailValues } from './cases.texts.js';
import { findDownload } from './forms.files.js';
import { notify } from './legalization.notifications.js';
import { notFound } from './legalization.service.js';
import { revisedPrice, toRevisedQuote } from './quotes.revisions.js';
import { newExpiry } from './quotes.service.js';
import { requestReview } from './reviews.service.js';

/*
 * What staff do with enquiries and applications. Every action adds an event to the history, in the
 * same transaction. Events with isShared are also shown to the customer.
 *
 * details of an event: EDITED { changes: [{ label, from, to }] }, ASSIGNED { from, to },
 * QUOTE_REVISED { before, after }, DOCUMENTS_REQUESTED { names }, DOCUMENT_RECEIVED { name, file },
 * DOCUMENT_CHECKED { name, result }, FILE_OPENED { file }, EXPORTED { kind, count, filters }
 */

export async function getEnquiry(id) {
  const enquiry = await findEnquiryDetails(id);
  if (!enquiry) throw notFound();
  return enquiry;
}

export const getCase = (kind, id) => (kind === 'application' ? getApplication(id) : getEnquiry(id));

/** An enquiry that became an application is not changed any more. */
export async function findEditableCase(kind, id) {
  if (kind === 'application') return findEditableApplication(id);
  const enquiry = await getEnquiry(id);
  if (enquiry.application) throw alreadyConverted();
  if (enquiry.archivedAt) {
    throw new AppError(409, 'ARCHIVED', 'Restore this from the archive before changing it');
  }
  return enquiry;
}

const byStaff = (user, event) => ({ actor: 'STAFF', createdById: user.id, ...event });
// Someone reacted to what the customer sent.
const SEEN = { hasCustomerNews: false };

export const statusEvent = ({ id, name }, event) => ({
  type: 'STATUS',
  statusId: id,
  statusName: name,
  isShared: true,
  ...event,
});

export async function changeStatus(kind, id, { statusId, note }, user) {
  const before = await findEditableCase(kind, id);
  const status = await repository.findStatus(statusId);
  const isOffered =
    status?.isActive && (kind === 'application' ? status.isForApplications : status.isForEnquiries);
  if (!isOffered && statusId !== before.status.id) {
    throw invalid([{ field: 'body.statusId', message: 'Choose a status from the list' }]);
  }
  if (statusId === before.status.id && !note) {
    throw invalid([{ field: 'body.statusId', message: 'Choose another status or write a note' }]);
  }
  await repository.updateCase(kind, id, {
    data: { statusId, ...SEEN },
    events: [statusEvent(status, byStaff(user, { note }))],
  });
  const row = await getCase(kind, id);
  if (kind === 'application') {
    notify('APPLICATION_UPDATED', row.email, emailValues(row, { note }));
    if (status.stage === 'COMPLETED' && before.status.stage !== 'COMPLETED') {
      requestReview(row, emailValues(row));
    }
  }
  return row;
}

export async function addNote(kind, id, { text }, user) {
  await getCase(kind, id);
  await repository.updateCase(kind, id, {
    data: SEEN,
    events: [byStaff(user, { type: 'NOTE', note: text })],
  });
  return getCase(kind, id);
}

export async function sendMessage(kind, id, { text }, user) {
  const row = await findEditableCase(kind, id);
  await repository.updateCase(kind, id, {
    data: SEEN,
    events: [byStaff(user, { type: 'MESSAGE', note: text, isShared: true })],
  });
  notify('STAFF_MESSAGE', row.email, emailValues(row, { message: text }));
  return getCase(kind, id);
}

export async function assign(kind, id, { userId }, user) {
  const { assignedTo } = await findEditableCase(kind, id);
  const next = userId ? await repository.findAssignee(userId) : null;
  if (userId && !next) {
    throw invalid([{ field: 'body.userId', message: 'Choose someone from the list' }]);
  }
  if ((assignedTo?.id ?? null) !== userId) {
    const details = { from: assignedTo?.email ?? null, to: next?.email ?? null };
    await repository.updateCase(kind, id, {
      data: { assignedToId: userId },
      events: [byStaff(user, { type: 'ASSIGNED', details })],
    });
  }
  return getCase(kind, id);
}

/** Replaces the price by one that staff set. The earlier price stays in the history. */
export async function reviseQuote(kind, id, { reason, ...input }, user) {
  const before = await findEditableCase(kind, id);
  if (!before.service) {
    throw new AppError(409, 'NO_SERVICE', 'Start an application and choose a service first');
  }
  const quote = toRevisedQuote(input, before.quote);
  // The customer of an enquiry can now go on with it, for as long as with any new quote.
  const ready =
    kind === 'enquiry' ? await repository.findStatusByKey('QUOTATION_GENERATED') : null;
  const events = [
    byStaff(user, {
      type: 'QUOTE_REVISED',
      note: reason,
      details: { before: before.quote, after: quote },
      isShared: true,
    }),
  ];
  if (ready && ready.id !== before.status.id) events.push(statusEvent(ready, byStaff(user)));
  await repository.updateCase(kind, id, {
    data: {
      ...revisedPrice(quote, before.pricingSnapshot),
      ...SEEN,
      ...(ready && { kind: 'QUOTE', statusId: ready.id, tokenExpiresAt: newExpiry() }),
    },
    events,
  });
  const row = await getCase(kind, id);
  notify('QUOTE_REVISED', row.email, emailValues(row, { reason }));
  return row;
}

export async function setArchived(kind, id, isArchived, user) {
  await getCase(kind, id);
  await repository.updateCase(kind, id, {
    data: { archivedAt: isArchived ? new Date() : null },
    events: [byStaff(user, { type: isArchived ? 'ARCHIVED' : 'RESTORED' })],
  });
  return getCase(kind, id);
}

// --- Documents ---

/** Moves an application to a status by itself, unless it is finished or closed. */
export async function automaticStatus({ status }, key) {
  if (status.key === key || ['COMPLETED', 'CLOSED'].includes(status.stage)) return null;
  return repository.findStatusByKey(key);
}

const requestedText = (items) =>
  items.map(({ name, note }) => `- ${name}${note ? `: ${note}` : ''}`).join('\n');

export async function requestDocuments(id, { items }, user) {
  const before = await findEditableApplication(id);
  const awaited = await automaticStatus(before, 'DOCUMENTS_AWAITED');
  await repository.createRequests(id, items, {
    data: { ...SEEN, ...(awaited && { statusId: awaited.id }) },
    events: [
      byStaff(user, {
        type: 'DOCUMENTS_REQUESTED',
        details: { names: items.map(({ name }) => name) },
        isShared: true,
      }),
      ...(awaited ? [statusEvent(awaited, byStaff(user))] : []),
    ],
  });
  const row = await getApplication(id);
  notify('DOCUMENTS_REQUESTED', row.email, emailValues(row, { requested: requestedText(items) }));
  return row;
}

const CHECKS = {
  ACCEPTED: { from: ['OPEN', 'SENT'] },
  // Asks for it again.
  OPEN: { from: ['SENT', 'ACCEPTED'] },
  CANCELLED: { from: ['OPEN', 'SENT'] },
};

/** status: ACCEPTED, CANCELLED, or OPEN to ask again, with the problem. */
export async function checkRequest(id, requestId, { status, problem }, user) {
  const before = await findEditableApplication(id);
  const request = before.requests.find((item) => item.id === requestId);
  if (!request) throw notFound();
  const isAgain = status === 'OPEN';
  const awaited = isAgain ? await automaticStatus(before, 'DOCUMENTS_AWAITED') : null;
  await repository.updateRequest(
    id,
    requestId,
    CHECKS[status].from,
    { status, problem: isAgain ? problem : null },
    {
      data: { ...SEEN, ...(awaited && { statusId: awaited.id }) },
      events: [
        byStaff(user, {
          type: 'DOCUMENT_CHECKED',
          note: isAgain ? problem : null,
          details: { name: request.name, result: status },
          isShared: true,
        }),
        ...(awaited ? [statusEvent(awaited, byStaff(user))] : []),
      ],
    },
  );
  const row = await getApplication(id);
  if (isAgain) {
    const requested = requestedText([{ name: request.name, note: problem }]);
    notify('DOCUMENTS_REQUESTED', row.email, emailValues(row, { requested }));
  }
  return row;
}

/** Who opened which document is part of the audit trail. */
export async function openFile(id, fileId, user) {
  const file = await findDownload(id, fileId);
  const event = byStaff(user, { type: 'FILE_OPENED', details: { file: file.name } });
  await repository.addEvent(event, { applicationId: id });
  return file;
}
