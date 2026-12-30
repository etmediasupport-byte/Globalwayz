import { PATHS } from '../../constants/paths.js';
import { serviceTypeName } from '../../constants/serviceTypes.js';
import { getAdminQuote, getLegalizationQuote } from '../../services/legalizationService.js';
import { PlaceLine, RegionLine } from './PlaceLines.jsx';

/*
 * Turns what the API returns for a page into what the sections need, so that no section has to know
 * whether it is on the page of a service, a combination, a country, a state or a city.
 */

const group = (title, key, items) => (items?.length > 0 ? [{ title, [key]: items }] : []);

// Customers cannot ask the price of a service that is not published yet, but its preview can.
const quoteFor = (isPreview) => (service, choices, options) =>
  isPreview
    ? getAdminQuote(service.id, choices, options)
    : getLegalizationQuote(service.slug, choices, options);

function backFromService({ parent, place, name, slug }) {
  if (place) return { to: `${PATHS.LEGALIZATION}/${slug}`, label: name };
  if (parent) return { to: `${PATHS.LEGALIZATION}/${parent.slug}`, label: parent.name };
  return { to: PATHS.LEGALIZATION, label: 'All services' };
}

/** A service, or one of its combinations with a destination and an issuing place. */
export function servicePageData(service, { isPreview = false } = {}) {
  const { hero, place, slug } = service;
  const { countryId, originCountryId, stateId } = place?.choices ?? {};
  const fetchQuote = quoteFor(isPreview);
  return {
    // Forms start again when this changes.
    key: JSON.stringify([slug, place?.choices]),
    back: backFromService(service),
    hero: {
      ...hero,
      eyebrow: serviceTypeName(service.type),
      image: hero.image ?? place?.destination?.image,
      note: place && <PlaceLine {...place} />,
    },
    destination: place?.destination,
    texts: service.sections,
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
    ],
    calculator: {
      slug,
      isPreview,
      fetchQuote: (choices, options) => fetchQuote(service, choices, options),
      lists: service,
      initial: place?.choices,
    },
    enquiry: { slug, isPreview, places: place && { countryId, originCountryId, stateId } },
  };
}

/** A destination country, or a state or city that issues documents. */
export function placePageData(place, { isPreview = false } = {}) {
  const isDestination = place.kind === 'countries';
  const { countryId, originCountryId, stateId } = place.choices;
  return {
    key: `${place.kind} ${place.slug}`,
    back: { to: PATHS.LEGALIZATION, label: 'All services' },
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
    documents: [],
    fields: [],
    faqs: [],
    reviews: [],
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
            fetchQuote: quoteFor(isPreview),
          }
        : null,
    enquiry: { isPreview, places: { countryId, originCountryId, stateId } },
  };
}
