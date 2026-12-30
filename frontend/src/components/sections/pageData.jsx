import { PATHS } from '../../constants/paths.js';
import { serviceTypeName } from '../../constants/serviceTypes.js';
import { formatDays } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';
import { PlaceLine, RegionLine } from './PlaceLines.jsx';

/*
 * Turns what the API returns for a page into what the sections need, so that no section has to know
 * whether it is on the page of a service, a combination, a country, a state or a city.
 */

const group = (title, key, items) => (items?.length > 0 ? [{ title, [key]: items }] : []);

const START = [
  { to: PATHS.HOME, label: 'Home' },
  { to: PATHS.LEGALIZATION, label: 'All services' },
];
const crumb = ({ name, slug }) => ({ to: `${PATHS.LEGALIZATION}/${slug}`, label: name });

function serviceTrail({ parent, place, name, slug }) {
  const trail = [...START, ...(parent ? [crumb(parent)] : []), crumb({ name, slug })];
  if (!place) return trail;
  const { destination, originName } = place;
  return [
    ...trail,
    {
      label: [destination?.name, originName && `issued in ${originName}`].filter(Boolean).join(', '),
    },
  ];
}

/** The price, the time and the documents at a glance, as far as they are known. */
function serviceFacts({ quote, documents }) {
  const options = quote?.isOffered ? quote.processingOptions : [];
  const required = documents.filter(({ isRequired }) => isRequired).length;
  return [
    quote?.isOffered &&
      quote.total && {
        id: 'price',
        label: 'Price for 1 document',
        value: formatMoney(quote.total, quote.currency),
      },
    options.length > 0 && {
      id: 'time',
      label: 'Processing time',
      value: formatDays(
        Math.min(...options.map(({ daysMin }) => daysMin)),
        Math.max(...options.map(({ daysMax }) => daysMax)),
      ),
    },
    required > 0 && { id: 'documents', label: 'Documents needed', value: required },
  ].filter(Boolean);
}

/** A service, or one of its combinations with a destination and an issuing place. */
export function servicePageData(service, { isPreview = false } = {}) {
  const { hero, place, slug } = service;
  const { countryId, originCountryId, stateId } = place?.choices ?? {};
  return {
    // Forms start again when this changes.
    key: JSON.stringify([slug, place?.choices]),
    trail: serviceTrail(service),
    facts: serviceFacts(service),
    hero: {
      ...hero,
      eyebrow: serviceTypeName(service.type),
      image: hero.image ?? place?.destination?.image,
      note: place && <PlaceLine {...place} />,
    },
    destination: place?.destination,
    texts: service.sections,
    steps: service.steps,
    documents: service.documents,
    fields: service.fields,
    faqs: service.faqs,
    reviews: service.reviews,
    quote: service.quote,
    links: [
      ...(place ? [] : group('Choose your document', 'services', service.children)),
      ...group(
        place ? 'Choose where it was issued' : 'Choose your destination',
        'places',
        service.combinations.map(({ path, ...link }) => ({
          ...link,
          to: `${PATHS.LEGALIZATION}/${slug}/${path}`,
        })),
      ),
      ...group('Similar services', 'services', service.related),
    ],
    // The props of QuoteCalculator.
    calculator: { service, isPreview, initial: place?.choices },
    enquiry: { slug, isPreview, places: place && { countryId, originCountryId, stateId } },
  };
}

/** A destination country, or a state or city that issues documents. */
export function placePageData(place, { isPreview = false } = {}) {
  const isDestination = place.kind === 'countries';
  const { countryId, originCountryId, stateId } = place.choices;
  return {
    key: `${place.kind} ${place.slug}`,
    trail: [
      ...START,
      ...(place.kind === 'cities'
        ? [{ to: `${PATHS.ISSUED_IN}/${place.state.slug}`, label: place.state.name }]
        : []),
      { label: place.name },
    ],
    facts: [],
    hero: {
      title: place.name,
      eyebrow: isDestination ? 'Documents for use in' : 'Documents issued in',
      description: place.description,
      image: place.image,
      country: isDestination ? place : null,
      note: isDestination ? null : <RegionLine state={place.state} country={place.country} />,
    },
    destination: isDestination ? place : null,
    texts: [],
    steps: place.steps,
    documents: place.documents,
    fields: [],
    faqs: place.faqs,
    reviews: place.reviews,
    quote: null,
    links: [
      ...group('Services', 'services', place.services),
      ...group(
        `Cities in ${place.name}`,
        'places',
        place.cities?.map(({ name, slug }) => ({
          name,
          to: `${PATHS.ISSUED_IN}/${place.slug}/${slug}`,
        })),
      ),
    ],
    calculator:
      place.services.length > 0
        ? {
            // A destination links to its own page of a service. Prices belong to the service itself.
            services: place.services.map((service) => ({
              ...service,
              slug: service.slug.split('/')[0],
            })),
            initial: place.choices,
            isPreview,
          }
        : null,
    enquiry: { isPreview, places: { countryId, originCountryId, stateId } },
  };
}
