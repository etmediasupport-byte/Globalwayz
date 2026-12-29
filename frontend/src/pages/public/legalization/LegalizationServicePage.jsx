import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { CountryFlag } from '../../../components/legalization/CountryFlag.jsx';
import { DestinationList } from '../../../components/legalization/DestinationList.jsx';
import { ServiceList } from '../../../components/legalization/ServiceList.jsx';
import { PriceCalculator } from '../../../components/legalization/PriceCalculator.jsx';
import { serviceTypeName } from '../../../constants/serviceTypes.js';
import { imageUrl } from '../../../utils/images.js';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { getLegalizationQuote, getLegalizationService } from '../../../services/legalizationService.js';
import { NotFoundPage } from '../../errors/NotFoundPage.jsx';
import { DestinationRequirements } from './DestinationRequirements.jsx';
import { EnquiryForm } from './EnquiryForm.jsx';
import { Faqs, PageSections, Reviews } from './PageSections.jsx';

/** items: [{ id, label, helpText, isRequired }] */
function Checklist({ title, items }) {
  if (items.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">{title}</h2>
      <ul className="mt-6 border-t border-line">
        {items.map(({ id, label, helpText, isRequired }) => (
          <li key={id} className="border-b border-line py-3.5">
            <p className="font-semibold">
              {label}
              {!isRequired && <span className="font-normal text-muted"> (optional)</span>}
            </p>
            {helpText && <p className="mt-0.5 text-muted">{helpText}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Which combination the page is about, with links to its places. */
function PlaceLine({ place }) {
  const { destination, originName, originPath } = place;
  return (
    <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-lg">
      <span className="inline-flex items-center gap-2">
        <CountryFlag country={destination} />
        <span>
          For use in{' '}
          <Link
            to={`${PATHS.DESTINATIONS}/${destination.slug}`}
            className="font-semibold hover:underline"
          >
            {destination.name}
          </Link>
        </span>
      </span>
      {originName && (
        <span>
          Issued in{' '}
          {originPath ? (
            <Link
              to={`${PATHS.ISSUED_IN}/${originPath}`}
              className="font-semibold hover:underline"
            >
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

function backLink({ parent, place, name, slug }) {
  if (place) return { to: `${PATHS.LEGALIZATION}/${slug}`, label: name };
  if (parent) return { to: `${PATHS.LEGALIZATION}/${parent.slug}`, label: parent.name };
  return { to: PATHS.LEGALIZATION, label: 'All services' };
}

/** A service, or one of its combinations with a destination and an issuing place. */
export default function LegalizationServicePage() {
  const { slug, ...address } = useParams();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['legalization', 'service', slug, address],
    queryFn: ({ signal }) => getLegalizationService(slug, address, { signal }),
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

  const { hero, place } = data;
  const image = hero.image ?? place?.destination.image;
  const back = backLink(data);

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <Link
        to={back.to}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        {back.label}
      </Link>
      {image && (
        <img
          src={imageUrl(image)}
          alt=""
          className="mt-4 aspect-3/1 w-full rounded-2xl object-cover"
        />
      )}
      <div className="mt-6 grid items-start gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        <div className="space-y-14">
          <div>
            <p className="font-semibold text-secondary">{serviceTypeName(data.type)}</p>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{hero.title}</h1>
            {place && <PlaceLine place={place} />}
            <p className="mt-5 text-xl leading-relaxed text-muted">{hero.summary}</p>
            {hero.description && (
              <p className="mt-5 leading-relaxed whitespace-pre-line">{hero.description}</p>
            )}
          </div>
          {!place && data.children.length > 0 && (
            <section>
              <h2 className="mb-5 text-3xl font-extrabold">Choose your document</h2>
              <ServiceList services={data.children} />
            </section>
          )}
          {data.combinations.length > 0 && (
            <section>
              <h2 className="mb-5 text-3xl font-extrabold">
                {place ? 'Choose where it was issued' : 'Choose your destination'}
              </h2>
              <DestinationList
                destinations={data.combinations.map(({ path, ...link }) => ({
                  ...link,
                  to: `${PATHS.LEGALIZATION}/${slug}/${path}`,
                }))}
              />
            </section>
          )}
          {place && <DestinationRequirements country={place.destination} />}
          <Checklist
            title="Documents you will need"
            items={data.documents.map(({ name, description, ...document }) => ({
              ...document,
              label: name,
              helpText: description,
            }))}
          />
          <PageSections sections={data.sections} />
          <Checklist title="What we will ask you" items={data.fields} />
          <Faqs faqs={data.faqs} />
          <Reviews reviews={data.reviews} />
        </div>
        <div key={JSON.stringify([slug, address])} className="space-y-6">
          <section className="rounded-xl border border-line bg-mist p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold">Check the price</h2>
            <PriceCalculator
              queryKey={slug}
              fetchQuote={(choices, options) => getLegalizationQuote(slug, choices, options)}
              lists={data}
              initial={place?.choices}
            />
          </section>
          <EnquiryForm
            slug={slug}
            places={
              place && {
                countryId: place.choices.countryId,
                originCountryId: place.choices.originCountryId,
                stateId: place.choices.stateId,
              }
            }
          />
        </div>
      </div>
    </div>
  );
}
