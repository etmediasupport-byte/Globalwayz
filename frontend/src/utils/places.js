// The same rules as backend/src/modules/legalization/legalization.places.js.
const KEYS = ['countryId', 'originCountryId', 'stateId'];

/** Higher means made for a more specific place. A destination counts more than an issuing place. */
export const closeness = ({ countryId, originCountryId, stateId }) =>
  (countryId ? 4 : 0) + (stateId ? 2 : 0) + (originCountryId ? 1 : 0);

/** Whether something made for one place is used for these choices. */
export const appliesTo = (item, choices) =>
  KEYS.every((key) => !item[key] || item[key] === choices[key]);

export const isSamePlace = (a, b) => KEYS.every((key) => (a[key] || null) === (b[key] || null));

/** Whether an item is used, rather than replaced by one made for a more specific place. */
export const isClosest = (item, items, choices) =>
  appliesTo(item, choices) &&
  !items.some((other) => appliesTo(other, choices) && closeness(other) > closeness(item));

/** "Kochi, Kerala, India", or "" when any place will do. */
export const issuedIn = ({ city, state, originCountry }) =>
  [city, state, originCountry]
    .filter(Boolean)
    .map(({ name }) => name)
    .join(', ');

/** The address of a combination after the service's own, such as "france/india/kerala". */
export const combinationPath = ({ country, originCountry, state, city }) =>
  [country, originCountry, state, city]
    .filter(Boolean)
    .map(({ slug }) => slug)
    .join('/');
