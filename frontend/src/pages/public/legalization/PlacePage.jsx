import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { CountryFlag } from '../../../components/legalization/CountryFlag.jsx';
import { ServiceList } from '../../../components/legalization/ServiceList.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { getLegalizationPlace } from '../../../services/legalizationService.js';
import { imageUrl } from '../../../utils/images.js';
import { NotFoundPage } from '../../errors/NotFoundPage.jsx';
import { DestinationRequirements } from './DestinationRequirements.jsx';

function Region({ state, country }) {
  if (!state) return country.name;
  return (
    <>
      <Link to={`${PATHS.ISSUED_IN}/${state.slug}`} className="hover:underline">
        {state.name}
      </Link>
      , {state.country.name}
    </>
  );
}

/** A destination country, or a state or city that issues documents. */
export default function PlacePage() {
  const { country, state, city } = useParams();
  const [kind, slug] = country
    ? ['countries', country]
    : city
      ? ['cities', city]
      : ['states', state];
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['legalization', 'place', kind, slug],
    queryFn: ({ signal }) => getLegalizationPlace(kind, slug, { signal }),
  });
  usePageMeta(data?.meta);

  if (isPending) return <LoadingScreen />;
  if (error?.status === 404) return <NotFoundPage />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <LoadError title="This page could not be loaded" error={error} onRetry={refetch} />
      </div>
    );
  }

  const isDestination = kind === 'countries';
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <Link
        to={PATHS.LEGALIZATION}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        All services
      </Link>
      {data.image && (
        <img
          src={imageUrl(data.image)}
          alt=""
          className="mt-4 aspect-3/1 w-full rounded-2xl object-cover"
        />
      )}
      <div className="mt-6 max-w-3xl">
        <p className="font-semibold text-secondary">
          {isDestination ? 'Documents for use in' : 'Documents issued in'}
        </p>
        <h1 className="flex items-center gap-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
          {isDestination && <CountryFlag country={data} className="h-9 w-13" />}
          {data.name}
        </h1>
        {!isDestination && (
          <p className="mt-2 text-lg text-muted">
            <Region state={data.state} country={data.country} />
          </p>
        )}
        {data.description && (
          <p className="mt-5 text-lg leading-relaxed whitespace-pre-line">{data.description}</p>
        )}
      </div>

      <div className="mt-14 space-y-14">
        <DestinationRequirements country={data} />
        <section>
          <h2 className="mb-5 text-3xl font-extrabold">Services</h2>
          {data.services.length > 0 ? (
            <ServiceList services={data.services} />
          ) : (
            <p className="text-lg text-muted">No services are available here yet.</p>
          )}
        </section>
        {data.cities?.length > 0 && (
          <section>
            <h2 className="mb-5 text-3xl font-extrabold">Cities in {data.name}</h2>
            <ul className="flex flex-wrap gap-x-8 gap-y-2">
              {data.cities.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`${PATHS.ISSUED_IN}/${data.slug}/${item.slug}`}
                    className="inline-block py-1 text-lg font-semibold hover:underline"
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
