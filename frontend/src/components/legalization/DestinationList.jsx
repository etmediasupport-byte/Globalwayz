import { Link } from 'react-router-dom';
import { CountryFlag } from './CountryFlag.jsx';

/** destinations: [{ to, name, isoCode?, flag? }] */
export function DestinationList({ destinations }) {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {destinations.map((destination) => (
        <li key={destination.to} className="border-t border-line">
          <Link
            to={destination.to}
            className="flex min-h-13 items-center gap-3 py-2 text-lg font-semibold hover:underline"
          >
            {destination.isoCode && <CountryFlag country={destination} />}
            {destination.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
