import { AppError } from '../../utils/AppError.js';
import { completeOrigin } from '../legalization/legalization.places.js';
import * as repository from './cms.repository.js';

/** The ids that identify a page of each kind. Any others are ignored. */
const KEYS = {
  SERVICE: ['serviceId', 'countryId', 'originCountryId', 'stateId', 'cityId'],
  COUNTRY: ['countryId'],
  STATE: ['stateId'],
  CITY: ['cityId'],
  SERVICE_TEMPLATE: [],
  PLACE_TEMPLATE: [],
};

/** The standard page that each kind of page follows. */
export const TEMPLATE_OF = {
  SERVICE: 'SERVICE_TEMPLATE',
  COUNTRY: 'PLACE_TEMPLATE',
  STATE: 'PLACE_TEMPLATE',
  CITY: 'PLACE_TEMPLATE',
};
const TEMPLATE_TITLES = {
  SERVICE_TEMPLATE: 'Standard page of services',
  PLACE_TEMPLATE: 'Standard page of countries, states and cities',
};
export const isTemplate = ({ kind }) => Object.hasOwn(TEMPLATE_TITLES, kind);

export const PAGE_KINDS = Object.keys(KEYS);

/** The fields that identify a page, for saving it. */
export function toTarget(input) {
  const ids = Object.fromEntries(KEYS[input.kind].map((key) => [key, input[key] ?? null]));
  if (isTemplate(input)) return { kind: input.kind, targetKey: input.kind };
  // The most specific issuing place says it all, and keeps the key short enough for an index.
  const { cityId, stateId, originCountryId } = ids;
  const key =
    input.kind === 'SERVICE'
      ? `SERVICE:${ids.serviceId}:${ids.countryId ?? '-'}:${cityId ?? stateId ?? originCountryId ?? '-'}`
      : `${input.kind}:${ids[KEYS[input.kind][0]]}`;
  return { kind: input.kind, ...ids, targetKey: key };
}

/** "Degree Certificate for France, issued in Kochi, Kerala, India", or the name of a place. */
export function titleOf({ kind, service, country, originCountry, state, city }) {
  if (TEMPLATE_TITLES[kind]) return TEMPLATE_TITLES[kind];
  if (kind !== 'SERVICE') return { COUNTRY: country, STATE: state, CITY: city }[kind]?.name ?? '';
  const origin = [city, state, originCountry]
    .filter(Boolean)
    .map(({ name }) => name)
    .join(', ');
  return `${service.name}${country ? ` for ${country.name}` : ''}${origin ? `, issued in ${origin}` : ''}`;
}

/** The address on the website. A service for an issuing place without a destination has none. */
function pathOf({ kind, service, country, originCountry, state, city }) {
  if (isTemplate({ kind })) return null;
  switch (kind) {
    case 'COUNTRY':
      return `/destinations/${country.slug}`;
    case 'STATE':
      return `/issued-in/${state.slug}`;
    case 'CITY':
      return `/issued-in/${city.state.slug}/${city.slug}`;
    default:
      if (originCountry && !country) return null;
      return ['/legalization', service, country, originCountry, state, city]
        .filter(Boolean)
        .map((part) => part.slug ?? part)
        .join('/');
  }
}

/** Checks what a page is about. Resolves to { target, title, path, stateId, names }. */
export async function resolveTarget(input) {
  const target = toTarget(input.kind === 'SERVICE' ? await completeOrigin(input) : input);
  const names = await repository.findTargetNames({
    service: target.serviceId,
    country: target.countryId,
    originCountry: target.originCountryId,
    state: target.stateId,
    city: target.cityId,
  });
  if (Object.values(names).some((item) => !item)) {
    throw new AppError(404, 'NOT_FOUND', 'The requested resource was not found');
  }
  const details = { kind: target.kind, ...names };
  return {
    target,
    title: titleOf(details),
    path: pathOf(details),
    names,
    // Only for finding the page a city inherits from. It is not saved with the page.
    stateId: target.stateId ?? names.city?.state.id ?? null,
  };
}
