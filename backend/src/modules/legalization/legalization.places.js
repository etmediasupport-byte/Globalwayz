import { AppError } from '../../utils/AppError.js';
import * as repository from './legalization.repository.js';

/**
 * Three places are kept apart everywhere:
 * - destination: countryId, where the document will be used
 * - origin:      originCountryId, stateId and cityId, where the document was issued
 * - delivery:    deliveryCountryId and deliveryStateId, where the finished document is sent.
 *                It is only recorded on applications and never changes the price or content.
 */

// --- Inheritance ---

/**
 * How closely a row was made for a place. The service itself is 0, then the issuing country, the
 * issuing state, the issuing city, the destination, and last the destination and issuing place
 * together. Only pages of the page editor can be made for a city.
 * Some records also belong to a category, or to neither: a service counts more than its category, and
 * that counts more than any place.
 */
export const closeness = ({ serviceId, categoryId, countryId, originCountryId, stateId, cityId }) =>
  (serviceId ? 32 : 0) +
  (categoryId ? 16 : 0) +
  (countryId ? 8 : 0) + (cityId ? 4 : 0) + (stateId ? 2 : 0) + (originCountryId ? 1 : 0);

/** Whether a row was made for this place, or for a wider one. */
export const isForPlace = (row, place) =>
  ['countryId', 'originCountryId', 'stateId'].every((key) => !row[key] || row[key] === place[key]);

/** Most specific first. All rows must already match the customer's choices. */
export const byCloseness = (rows) => rows.toSorted((a, b) => closeness(b) - closeness(a));

/** The rows of the most specific place that has any. They replace those of wider places. */
export function pickClosest(rows) {
  const best = Math.max(...rows.map(closeness));
  return rows.filter((row) => closeness(row) === best);
}

/**
 * The same for records that can also belong to a category. categoryIds: the category of the service
 * and those above it, closest first.
 */
export function pickForPage(rows, categoryIds = []) {
  const nearest = categoryIds.find((id) => rows.some(({ categoryId }) => categoryId === id));
  return pickClosest(rows.filter(({ categoryId }) => !categoryId || categoryId === nearest));
}

/** Identifies a place in unique indexes, because MySQL ignores NULL in those. */
export const placeKey = ({ countryId, originCountryId, stateId }) =>
  `${countryId ?? '-'}:${stateId ?? originCountryId ?? '-'}`;

// --- Origin ---

const problem = (field, message) =>
  new AppError(422, 'VALIDATION_ERROR', message, [{ field: `body.${field}`, message }]);

/** Adds the state of a city and the country of a state, and refuses places that do not match. */
export async function completeOrigin(choices) {
  const { cityId, originCountryId } = choices;
  let { stateId } = choices;
  if (cityId) {
    const city = await repository.findCity(cityId);
    if (!city || (stateId && city.stateId !== stateId)) {
      throw problem('cityId', 'This city is not in the chosen state');
    }
    stateId = city.stateId;
  }
  if (!stateId) return choices;
  const state = await repository.findState(stateId);
  if (!state || (originCountryId && state.countryId !== originCountryId)) {
    throw problem('stateId', 'This state is not in the chosen country');
  }
  return { ...choices, stateId, originCountryId: state.countryId };
}

export async function checkDelivery({ deliveryCountryId, deliveryStateId }) {
  if (!deliveryStateId) return;
  const state = await repository.findState(deliveryStateId);
  if (!state || state.countryId !== deliveryCountryId) {
    throw problem('deliveryStateId', 'This state is not in the delivery country');
  }
}

// --- Combinations ---

// list: the service's own list that limits this part, where an empty list means no limit.
const PARTS = [
  { key: 'countryId', relation: 'country', list: 'countries' },
  { key: 'originCountryId', relation: 'originCountry', list: 'originCountries' },
  { key: 'stateId', relation: 'state', list: 'states' },
  { key: 'cityId', relation: 'city', list: 'cities' },
  { key: 'visaCategoryId', relation: 'visaCategory' },
];

const isInList = (list = [], id) => !id || list.length === 0 || list.some((item) => item.id === id);

function placeProblem(service, row) {
  for (const { key, relation, list } of PARTS) {
    if (!row[key]) continue;
    const { name, isActive } = row[relation];
    if (!isActive) return `${name} is inactive`;
    if (!isInList(service[list], row[key])) return `${name} is not in the lists of this service`;
  }
  return null;
}

/** Why customers cannot see a combination, or null when they can. */
export function whyHidden(service, row) {
  if (!row.isActive) return 'The combination is inactive';
  if (!row.isPublished) return 'The combination is a draft';
  if (!service.isActive) return 'The service is inactive';
  if (!service.isPublished) return 'The service is a draft';
  if (!service.category.isActive) return 'The service category is inactive';
  return placeProblem(service, row);
}

/** The combinations that may be offered, whether or not the service itself is published yet. */
export const validMappings = (service) =>
  service.mappings.filter(
    (row) => row.isActive && row.isPublished && placeProblem(service, row) === null,
  );

/** Choices that were not made yet never rule a combination out. */
export const isCovered = (rows, choices) =>
  rows.some((row) =>
    PARTS.every(({ key }) => !row[key] || !choices[key] || row[key] === choices[key]),
  );

/**
 * Returns a function that tells whether the service is offered for some choices.
 * service: the result of findOffer in the repository. Its mappings may be only those that match
 * the choices; hasMappings tells whether it has any at all.
 */
export function offerOf(service) {
  const rows = service.hasMappings ? validMappings(service) : null;
  return (choices) =>
    PARTS.every(({ key, list }) => !list || isInList(service[list], choices[key])) &&
    (!rows || isCovered(rows, choices));
}

export const isOffered = (service, choices) => offerOf(service)(choices);
