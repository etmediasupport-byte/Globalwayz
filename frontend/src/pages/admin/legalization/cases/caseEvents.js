import { formatMoney } from '../../../../utils/money.js';
import { REQUEST_STATUSES } from '../statuses.js';

/* The words for what happened to a case. */

const ACTORS = { CUSTOMER: 'Customer', SYSTEM: 'Automatic' };
export const actorOf = ({ actor, createdBy }) => createdBy?.email ?? ACTORS[actor] ?? 'Staff';

const priceOf = (quote) =>
  quote?.total ? formatMoney(quote.total, quote.currency) : 'no price';

const TITLES = {
  CREATED: ({ statusName }) => `Received${statusName ? ` as “${statusName}”` : ''}`,
  STATUS: ({ statusName }) => `Status: ${statusName}`,
  NOTE: () => 'Internal note',
  MESSAGE: ({ actor }) => (actor === 'CUSTOMER' ? 'Message from the customer' : 'Message sent'),
  EDITED: () => 'Details changed',
  ASSIGNED: ({ details }) => (details.to ? `Assigned to ${details.to}` : 'Assigned to nobody'),
  QUOTE_REVISED: ({ details }) =>
    `Price changed from ${priceOf(details.before)} to ${priceOf(details.after)}`,
  DOCUMENTS_REQUESTED: ({ details }) => `Asked for ${details.names.join(', ')}`,
  DOCUMENT_RECEIVED: ({ details }) => `Received ${details.name}: ${details.file}`,
  DOCUMENT_CHECKED: ({ details }) =>
    details.result === 'OPEN'
      ? `Asked for ${details.name} again`
      : `${details.name}: ${REQUEST_STATUSES.find(({ id }) => id === details.result).name}`,
  FILE_OPENED: ({ details }) => `Downloaded ${details.file}`,
  ARCHIVED: () => 'Archived',
  RESTORED: () => 'Restored from the archive',
  EXPORTED: ({ details }) =>
    `Exported ${details.count} ${details.kind === 'enquiry' ? 'enquiries' : 'applications'}`,
};
export const eventTitle = (event) => TITLES[event.type](event);
