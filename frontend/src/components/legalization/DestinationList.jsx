import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LINK_CARD } from '../sections/cardStyles.js';
import { CountryFlag } from './CountryFlag.jsx';

/** destinations: [{ to, name, isoCode?, flag? }] */
export function DestinationList({ destinations }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {destinations.map((destination) => (
        <li key={destination.to}>
          <Link
            to={destination.to}
            className={`${LINK_CARD} flex min-h-14 items-center gap-3 px-4 py-2 text-lg font-semibold`}
          >
            {destination.isoCode && <CountryFlag country={destination} />}
            <span className="min-w-0 flex-1 break-words">{destination.name}</span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-secondary" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
