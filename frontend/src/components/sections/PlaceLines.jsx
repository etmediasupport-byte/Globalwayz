import { Link } from 'react-router-dom';
import { PATHS } from '../../constants/paths.js';
import { CountryFlag } from '../legalization/CountryFlag.jsx';

const strong = 'font-semibold hover:underline';

/** Which combination a page is about, with links to its places. */
export function PlaceLine({ destination, originName, originPath }) {
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-lg">
      {destination && (
        <span className="inline-flex items-center gap-2">
          <CountryFlag country={destination} />
          <span>
            For use in{' '}
            <Link to={`${PATHS.DESTINATIONS}/${destination.slug}`} className={strong}>
              {destination.name}
            </Link>
          </span>
        </span>
      )}
      {originName && (
        <span>
          Issued in{' '}
          {originPath ? (
            <Link to={`${PATHS.ISSUED_IN}/${originPath}`} className={strong}>
              {originName}
            </Link>
          ) : (
            <strong className="font-semibold">{originName}</strong>
          )}
        </span>
      )}
    </p>
  );
}

/** Where a state or city is. */
export function RegionLine({ state, country }) {
  return (
    <p className="mt-2 text-lg text-muted">
      {state ? (
        <>
          <Link to={`${PATHS.ISSUED_IN}/${state.slug}`} className="hover:underline">
            {state.name}
          </Link>
          , {state.country.name}
        </>
      ) : (
        country.name
      )}
    </p>
  );
}
