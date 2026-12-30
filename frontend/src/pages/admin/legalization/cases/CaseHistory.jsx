import { useState } from 'react';
import { ToggleButton } from '../../../../components/ui/ToggleButton.jsx';
import { formatDateTime } from '../../../../utils/dates.js';
import { actorOf, eventTitle } from './caseEvents.js';

export function EventDetails({ note, details }) {
  return (
    <>
      {note && <p className="mt-1 wrap-anywhere whitespace-pre-line">{note}</p>}
      {details?.changes && (
        <ul className="mt-1 space-y-1">
          {details.changes.map(({ label, from, to }, index) => (
            <li key={index} className="wrap-anywhere">
              <span className="font-medium">{label}:</span>{' '}
              <del className="text-muted">{from || 'empty'}</del> →{' '}
              <ins className="no-underline">{to || 'empty'}</ins>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const FILTERS = [
  { id: 'all', name: 'Everything', isShown: () => true },
  { id: 'status', name: 'Statuses', isShown: ({ type }) => ['CREATED', 'STATUS'].includes(type) },
  { id: 'talk', name: 'Messages and notes', isShown: ({ type }) => ['MESSAGE', 'NOTE'].includes(type) },
];

/** Everything that happened, newest first. */
export function CaseHistory({ events }) {
  const [filter, setFilter] = useState(FILTERS[0]);
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <ToggleButton key={item.id} isOn={item === filter} onClick={() => setFilter(item)}>
            {item.name}
          </ToggleButton>
        ))}
      </div>
      <ol className="space-y-5 border-l-2 border-line pl-5">
        {events.filter(filter.isShown).map((event) => (
          <li key={event.id} className="relative">
            <span
              aria-hidden="true"
              className={`absolute top-2 -left-[1.7rem] size-3 rounded-full ${event.actor === 'CUSTOMER' ? 'bg-teal' : 'bg-primary'}`}
            />
            <p className="font-semibold wrap-anywhere">{eventTitle(event)}</p>
            <EventDetails {...event} />
            <p className="mt-1 text-sm wrap-anywhere text-muted">
              {formatDateTime(event.createdAt)}, {actorOf(event)}
              {event.isShared && ', shown to the customer'}
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}
