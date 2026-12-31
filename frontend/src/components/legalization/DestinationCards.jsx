import { Link } from 'react-router-dom';
import { PATHS } from '../../constants/paths.js';
import { formatDays } from '../../utils/dates.js';
import { imageUrl } from '../../utils/images.js';
import { formatMoney } from '../../utils/money.js';
import { CountryFlag } from './CountryFlag.jsx';

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-white/80">{label}</dt>
      <dd className="text-lg font-bold">{children}</dd>
    </div>
  );
}

function Card({ country }) {
  const { name, slug, image, price, time } = country;
  return (
    <Link
      to={`${PATHS.DESTINATIONS}/${slug}`}
      className="group relative flex min-h-96 flex-1 flex-col justify-end overflow-hidden rounded-3xl bg-primary text-white transition duration-200 hover:shadow-xl hover:shadow-primary/25 motion-safe:hover:-translate-y-1"
    >
      {image && (
        <img
          src={imageUrl(image)}
          alt=""
          loading="lazy"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
        />
      )}
      {/* Keeps the text readable on any photo. */}
      <div className="relative bg-linear-to-t from-primary via-primary/85 to-transparent px-6 pt-24 pb-6">
        <CountryFlag country={country} className="h-6 w-9" />
        <h3 className="mt-2 text-2xl font-extrabold wrap-anywhere">{name}</h3>
        <dl className="mt-4 flex flex-wrap justify-between gap-x-6 gap-y-3 border-t border-white/30 pt-4">
          {time && <Fact label="Ready in">{formatDays(time.daysMin, time.daysMax)}</Fact>}
          <Fact label={price ? 'Starting from' : 'Price'}>
            {price ? formatMoney(price.total, price.currency) : 'On request'}
          </Fact>
        </dl>
      </div>
    </Link>
  );
}

/** destinations: countries with a price ({ total, currency }) and time ({ daysMin, daysMax }) or null */
export const DestinationCards = ({ destinations }) => (
  <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {destinations.map((country) => (
      <li key={country.id} className="flex">
        <Card country={country} />
      </li>
    ))}
  </ul>
);
