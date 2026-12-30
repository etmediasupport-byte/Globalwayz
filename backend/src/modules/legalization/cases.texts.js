import { WEBSITE } from '../../utils/website.js';

/*
 * An enquiry and an application have much in common, so together they are called cases. kind is
 * "enquiry" or "application".
 */

const REFERENCE_PREFIX = 'GWL-';
export const toReference = (number) => `${REFERENCE_PREFIX}${String(number).padStart(6, '0')}`;

/** Accepts "GWL-000042", "gwl-42" or "42". */
export function parseReference(text) {
  const match = /^(?:gwl-?)?0*(\d{1,9})$/i.exec(text);
  return match ? Number(match[1]) : null;
}

export const customerOf = ({ customerName, name }) => customerName ?? name;

export const priceText = ({ quote, total }) => {
  if (!quote) return '';
  return total === null ? 'To be confirmed' : `${quote.currency} ${quote.total}`;
};

const joined = (...places) =>
  places
    .filter(Boolean)
    .map(({ name }) => name)
    .join(', ');

const deliveryText = ({ deliveryAddress, deliveryState, deliveryCountry }) =>
  [deliveryAddress, joined(deliveryState, deliveryCountry)].filter(Boolean).join('\n');

/** What can be said about a case: [label, text(row)]. Used for the audit trail and for exports. */
export const CUSTOMER_COLUMNS = [
  ['Customer', customerOf],
  ['Email', ({ email }) => email],
  ['Phone', ({ phone }) => phone],
];
export const ORDER_COLUMNS = [
  ['Service', ({ service }) => service?.name],
  ['Issued in', ({ city, state, originCountry }) => joined(city, state, originCountry)],
  ['Used in', ({ country }) => country?.name],
  ['Visa category', ({ visaCategory }) => visaCategory?.name],
  ['Documents', ({ documentCount }) => documentCount],
  ['Processing type', ({ processingOption }) => processingOption?.name],
  ['Translation', ({ translationOption }) => translationOption?.name],
  ['Pages to translate', ({ translationPages }) => translationPages || ''],
];
export const DELIVERY_COLUMN = ['Deliver to', deliveryText];

function answerText({ type, text, value }) {
  if (text !== undefined && text !== null) return String(text);
  if (value === true) return 'Yes';
  if (type === 'FILE') return value.map(({ name }) => name).join(', ');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
const answerRows = (answers) => (answers ?? []).map((answer) => [answer.label, answerText(answer)]);

const describe = (row) => [
  ...[...CUSTOMER_COLUMNS, ...ORDER_COLUMNS, DELIVERY_COLUMN].map(([label, text]) => [
    label,
    String(text(row) ?? ''),
  ]),
  ...answerRows(row.answers),
];

function difference(before, after) {
  const old = new Map(before);
  const now = new Map(after);
  return [...new Set([...old.keys(), ...now.keys()])]
    .map((label) => ({ label, from: old.get(label) ?? '', to: now.get(label) ?? '' }))
    .filter(({ from, to }) => from !== to);
}

/** What was changed, as [{ label, from, to }]. */
export const changesBetween = (before, after) => difference(describe(before), describe(after));
export const changesInAnswers = (before, after) => difference(answerRows(before), answerRows(after));

/** Fills in the emails about a case. The tracking page asks who is there, so its link has no secret. */
export const emailValues = (row, extra) => ({
  name: customerOf(row),
  email: row.email,
  phone: row.phone,
  reference: row.reference ?? toReference(row.number),
  service: row.service?.name ?? 'Not chosen',
  documents: row.documentCount,
  price: priceText(row),
  status: row.status?.name,
  note: '',
  trackingLink: `${WEBSITE}/track`,
  ...extra,
});
