import { PERMISSIONS } from '../../constants/permissions.js';
import { withReference } from './applications.service.js';
import * as applications from './applications.repository.js';
import * as repository from './cases.repository.js';
import {
  CUSTOMER_COLUMNS,
  customerOf,
  DELIVERY_COLUMN,
  ORDER_COLUMNS,
  parseReference,
  toReference,
} from './cases.texts.js';
import { PAGE_SIZE, toPage } from './legalization.service.js';

/* The lists of enquiries and applications, their export, and the audit trail. */

const LISTS = {
  enquiry: {
    find: applications.listEnquiries,
    toItem: (item) => item,
    searched: ['name', 'email', 'phone', 'reference'],
  },
  application: {
    find: applications.listApplications,
    toItem: withReference,
    searched: ['customerName', 'email', 'phone'],
  },
};
const SEARCHED_RELATIONS = ['service', 'country', 'state', 'visaCategory'];

export const seesAll = ({ permissions }) =>
  permissions.includes(PERMISSIONS.LEGALIZATION_ALL_APPLICATIONS);

const DAY = 24 * 60 * 60 * 1000;
/** Days are those of India, where the company works. */
const startOf = (day) => new Date(`${day}T00:00:00+05:30`);
const betweenDays = ({ from, to }) =>
  (from || to) && {
    createdAt: {
      ...(from && { gte: startOf(from) }),
      ...(to && { lt: new Date(startOf(to).getTime() + DAY) }),
    },
  };

const ASSIGNED = { none: () => null, me: ({ id }) => id };

/** Every word must be found somewhere, so "asha uae" finds what Asha ordered for the UAE. */
function searchFor(kind, q) {
  const words = q.split(/\s+/).filter(Boolean);
  return words.map((word) => {
    const number = kind === 'application' && parseReference(word);
    return {
      OR: [
        ...LISTS[kind].searched.map((key) => ({ [key]: { contains: word } })),
        ...SEARCHED_RELATIONS.map((key) => ({ [key]: { name: { contains: word } } })),
        ...(number ? [{ number }] : []),
      ],
    };
  });
}

/** Without the permission to see everything, only what is assigned to the user is found. */
function whereFor(kind, query, user) {
  const { q, status, parentId, assignedTo, news } = query;
  return {
    archivedAt: status === 'archived' ? { not: null } : null,
    ...(status && status !== 'archived' && { statusId: status }),
    ...(parentId && { serviceId: parentId }),
    ...Object.fromEntries(
      ['countryId', 'originCountryId', 'stateId']
        .filter((key) => query[key])
        .map((key) => [key, query[key]]),
    ),
    ...(assignedTo && { assignedToId: (ASSIGNED[assignedTo] ?? (() => assignedTo))(user) }),
    ...(news && { hasCustomerNews: true }),
    ...betweenDays(query),
    AND: [...searchFor(kind, q), ...(seesAll(user) ? [] : [{ assignedToId: user.id }])],
  };
}

const pageWindow = (page) => ({ skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });

export async function listCases(kind, query, user) {
  const { find, toItem } = LISTS[kind];
  const where = whereFor(kind, query, user);
  const result = toPage(await find({ where, ...pageWindow(query.page) }), query.page);
  return { ...result, items: result.items.map(toItem) };
}

// --- Export ---

const MAX_ROWS = 20_000;
const BATCH = 500;
const linesText = ({ quote }) =>
  [
    ...(quote?.lines ?? []).map(({ name, amount }) => `${name}: ${amount}`),
    ...(quote?.discounts ?? []).map(({ name, amount }) => `${name}: -${amount}`),
    ...(quote?.taxes ?? []).map(({ name, rate, amount }) => `${name} (${rate}%): ${amount}`),
  ].join('\n');
const inIndia = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'short',
  timeStyle: 'short',
});

const EXPORTED = (kind) => [
  ['Reference', ({ reference }) => reference],
  ...CUSTOMER_COLUMNS,
  ...ORDER_COLUMNS,
  ...(kind === 'application' ? [DELIVERY_COLUMN] : [['Message', ({ message }) => message]]),
  ['Currency', ({ currency }) => currency],
  ['Total', ({ total }) => total],
  ['Price breakdown', linesText],
  ['Status', ({ status }) => status.name],
  ['Assigned to', ({ assignedTo }) => assignedTo?.email],
  ['Received (India)', ({ createdAt }) => inIndia.format(createdAt)],
  ['Last changed (India)', ({ updatedAt }) => inIndia.format(updatedAt)],
];

/** Spreadsheets run text that starts like a formula, so customers could sneak one in. */
export function toCell(value) {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Everything the filters match, as the text of a CSV file. Who exported it is kept in the audit trail. */
export async function exportCases(kind, query, user) {
  const { find, toItem } = LISTS[kind];
  const columns = EXPORTED(kind);
  const where = whereFor(kind, query, user);
  const rows = [columns.map(([label]) => toCell(label))];
  for (let skip = 0; skip < MAX_ROWS; skip += BATCH) {
    const { items } = await find({ where, skip, take: BATCH });
    rows.push(...items.map(toItem).map((row) => columns.map(([, text]) => toCell(text(row)))));
    if (items.length < BATCH) break;
  }
  await repository.addEvent({
    type: 'EXPORTED',
    actor: 'STAFF',
    createdById: user.id,
    details: { kind, count: rows.length - 1, filters: query },
  });
  // The mark at the start tells Excel that the text is UTF-8.
  return `\uFEFF${rows.map((row) => row.join(',')).join('\r\n')}\r\n`;
}

// --- Audit trail ---

export async function listAudit({ type, createdById, page, ...query }) {
  const where = {
    ...(type && { type }),
    ...(createdById && { createdById }),
    ...betweenDays(query),
  };
  const { items, total } = await repository.listEvents({ where, ...pageWindow(page) });
  const toItem = ({ enquiry, application, ...event }) => {
    const found = application ?? enquiry;
    return {
      ...event,
      case: found && {
        kind: application ? 'application' : 'enquiry',
        id: found.id,
        reference: found.reference ?? toReference(found.number),
        customer: customerOf(found),
      },
    };
  };
  return toPage({ items: items.map(toItem), total }, page);
}
