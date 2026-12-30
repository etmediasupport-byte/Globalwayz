import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CopyPlus, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { PATHS } from '../../../constants/paths.js';
import { copyContent, getContentLevels, getItem } from '../../../services/legalizationService.js';
import { pageEditorPath } from '../../../utils/pageTarget.js';
import { appliesTo, closeness, isSamePlace } from '../../../utils/places.js';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES } from './resources.js';
import { LEGALIZATION_KEY, useChange } from './useLegalization.js';

const REPLACES = 'As soon as a level has its own items, they replace all items of the wider levels.';
const TABS = [
  {
    id: 'heroes',
    label: 'Hero content',
    note: 'Each part that is left empty comes from the next wider level, and last from the service.',
  },
  { id: 'prices', label: 'Pricing', note: 'The rule of the most specific level that fits is used. Test it in the pricing simulator.' },
  {
    id: 'processing-times',
    label: 'Processing time',
    note: 'A change replaces the wider one for the same processing option. Other options stay as they are.',
  },
  { id: 'documents', label: 'Required documents', note: REPLACES },
  {
    id: 'fields',
    label: 'Application form',
    note: `${REPLACES} Fields for all services are always asked.`,
  },
  { id: 'sections', label: 'Detailed content', note: REPLACES },
  { id: 'steps', label: 'Process steps', note: REPLACES },
  { id: 'faqs', label: 'FAQs', note: REPLACES },
  { id: 'seo', label: 'SEO', note: 'The entry of the most specific level is used.' },
];

/** The levels a combination takes its content from, widest first. */
function levelsOf({ country, countryId, originCountry, originCountryId, state, stateId }) {
  const origins = [
    ...(originCountryId
      ? [{ name: originCountry.name, originCountryId, stateId: null }]
      : []),
    ...(stateId ? [{ name: state.name, originCountryId, stateId }] : []),
  ];
  return [
    { label: 'Whole service', countryId: null, originCountryId: null, stateId: null },
    ...origins.map(({ name, ...origin }) => ({
      label: `Issued in ${name}`,
      countryId: null,
      ...origin,
    })),
    { label: `Used in ${country.name}`, countryId, originCountryId: null, stateId: null },
    ...origins.map(({ name, ...origin }) => ({
      label: `Used in ${country.name}, issued in ${name}`,
      countryId,
      ...origin,
    })),
  ];
}

const placeOf = ({ countryId, originCountryId, stateId }) => ({
  countryId,
  originCountryId,
  stateId,
});

/** Everything customers see for one combination, and at which level each part is set. */
function Content({ row, levels, counts }) {
  const { serviceId } = row;
  const [searchParams, setSearchParams] = useSearchParams();
  const [chosen, setChosen] = useState(levels.length - 1);
  const tab = TABS.find(({ id }) => id === searchParams.get('tab')) ?? TABS[0];
  const level = levels[chosen];
  const copy = useChange(({ from, to }) => copyContent(tab.id, from, to));

  const countOf = (place) =>
    counts[tab.id].find((item) => isSamePlace(item, place))?.count ?? 0;
  const closestOf = (candidates) =>
    candidates
      .filter((item) => countOf(item) > 0)
      .toSorted((a, b) => closeness(b) - closeness(a))[0];

  const inUse = closestOf(levels);
  const wider = closestOf(levels.filter((item) => item !== level && appliesTo(item, level)));

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map(({ id, label }) => (
          <ToggleButton
            key={id}
            isOn={id === tab.id}
            onClick={() => setSearchParams({ tab: id }, { replace: true })}
          >
            {label}
          </ToggleButton>
        ))}
      </div>

      <fieldset className="mb-5 rounded-xl border border-line bg-white p-4 sm:p-5">
        <legend className="sr-only">Level</legend>
        <p className="text-lg font-bold">Which level do you want to change?</p>
        <p className="mt-1 max-w-3xl text-muted">{tab.note}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {levels.map((item, index) => (
            <ToggleButton key={item.label} isOn={index === chosen} onClick={() => setChosen(index)}>
              {item.label} ({countOf(item)})
            </ToggleButton>
          ))}
        </div>
        <p className="mt-4">
          {inUse ? (
            <>
              In use for this combination: <strong>{inUse.label}</strong>
            </>
          ) : (
            <>
              Nothing is set at any level yet.
              {LEGALIZATION_RESOURCES[tab.id].hasScope &&
                ' Customers see what is set for its category, or for all services.'}
            </>
          )}
        </p>
        {wider && countOf(level) === 0 && (
          <Button
            variant="outline"
            className="mt-3"
            disabled={copy.isPending}
            onClick={() =>
              copy.mutate({
                from: { serviceId, ...placeOf(wider) },
                to: { serviceId, ...placeOf(level) },
                message: 'Copied',
              })
            }
          >
            <CopyPlus aria-hidden="true" className="size-5" />
            Start from a copy of “{wider.label}”
          </Button>
        )}
      </fieldset>

      <ResourceManager
        key={`${tab.id}-${chosen}`}
        name={tab.id}
        resource={LEGALIZATION_RESOURCES[tab.id]}
        scope={{ serviceId, ...placeOf(level) }}
      />
    </>
  );
}

export function CombinationEditor({ id }) {
  const mapping = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'mappings', 'item', id],
    queryFn: ({ signal }) => getItem('mappings', id, { signal }),
  });
  const row = mapping.data;
  const counts = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'content-levels', id],
    queryFn: ({ signal }) =>
      getContentLevels({ serviceId: row.serviceId, ...placeOf(row) }, { signal }),
    enabled: Boolean(row),
  });
  const error = mapping.error ?? counts.error;
  const { nameOf, pathOf } = LEGALIZATION_RESOURCES.mappings;

  return (
    <>
      <Link
        to={`${PATHS.ADMIN}/legalization/service-mapping`}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        Service Mapping
      </Link>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-primary">
        {row ? nameOf(row) : 'Combination'}
      </h1>
      {row && (
        <p className="mt-2 mb-4">
          {row.hiddenBecause ? (
            <>
              <strong>Not on the website.</strong> {row.hiddenBecause}.
            </>
          ) : (
            <a
              href={`${PATHS.LEGALIZATION}/${pathOf(row)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 font-semibold hover:underline"
            >
              View on the website
              <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          )}
        </p>
      )}
      {row && (
        <ButtonLink
          variant="outline"
          className="mb-6 bg-white"
          to={pageEditorPath({ ...placeOf(row), kind: 'SERVICE', serviceId: row.serviceId, cityId: row.cityId })}
        >
          Edit the page
        </ButtonLink>
      )}
      {error && (
        <LoadError
          title="The combination could not be loaded"
          error={error}
          onRetry={() => (mapping.error ? mapping.refetch() : counts.refetch())}
        />
      )}
      {!error && !counts.data && <p role="status">Loading…</p>}
      {!error && counts.data && <Content row={row} levels={levelsOf(row)} counts={counts.data} />}
    </>
  );
}
