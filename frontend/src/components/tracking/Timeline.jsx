import { formatDateTime } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';

const priceOf = (price) =>
  price?.total ? formatMoney(price.total, price.currency) : 'to be confirmed';

const TITLES = {
  CREATED: ({ status }) => status ?? 'Received',
  STATUS: ({ status }) => status,
  MESSAGE: ({ isByYou }) => (isByYou ? 'Your message' : 'Message from Globalwayz'),
  QUOTE_REVISED: ({ before, after }) =>
    before?.total
      ? `Price changed from ${priceOf(before)} to ${priceOf(after)}`
      : `Your price is ${priceOf(after)}`,
  DOCUMENTS_REQUESTED: ({ names }) => `We asked for ${names.join(', ')}`,
  DOCUMENT_RECEIVED: ({ document, file }) => `You sent ${document}: ${file}`,
  DOCUMENT_CHECKED: ({ document, result }) =>
    ({
      ACCEPTED: `We accepted ${document}`,
      CANCELLED: `We do not need ${document} any more`,
      OPEN: `We asked for ${document} again`,
    })[result],
};

/** What happened so far, newest first. */
export const Timeline = ({ events }) => (
  <ol className="space-y-5 border-l-2 border-line pl-5">
    {events.map((event) => (
      <li key={event.id} className="relative">
        <span
          aria-hidden="true"
          className={`absolute top-2 -left-[1.7rem] size-3 rounded-full ${event.isByYou ? 'bg-teal' : 'bg-primary'}`}
        />
        <p className="font-semibold wrap-anywhere">{TITLES[event.type]?.(event)}</p>
        {event.note && <p className="mt-1 wrap-anywhere whitespace-pre-line">{event.note}</p>}
        <p className="mt-1 text-sm text-muted">{formatDateTime(event.createdAt)}</p>
      </li>
    ))}
  </ol>
);
