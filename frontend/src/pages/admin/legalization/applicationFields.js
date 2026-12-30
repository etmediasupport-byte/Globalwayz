import { isOptionOffered } from '../../../utils/options.js';
import { isClosest } from '../../../utils/places.js';

/** Whether the service offers a processing option there: its most specific change decides. */
function isAvailable(option, values) {
  const { isForAllServices, times } = option;
  const own = times.filter(({ serviceId }) => serviceId === values.serviceId);
  return own.find((time) => isClosest(time, own, values))?.isAvailable ??
    (isForAllServices && isOptionOffered(option, values));
}

/** Offers an option that was saved before in any case, even if it was changed since. */
const offered = (isOffered, saved) => (option, values) =>
  option.id === saved || (option.isActive && isOffered(option, values));

const select = (name, label, options, emptyLabel, extra) => ({
  name,
  label,
  kind: 'select',
  options,
  emptyLabel,
  ...extra,
});

/** saved: the application or enquiry the form starts from. */
export const applicationFields = (saved = {}) => [
  { name: 'customerName', label: 'Customer name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone', inputType: 'tel', optional: true },
  select('serviceId', 'Service', 'services'),
  { name: 'destinationHeading', label: 'Destination', kind: 'heading' },
  select('countryId', 'Country where the document will be used', 'countries', 'Not chosen'),
  select('visaCategoryId', 'Visa category', 'visaCategories', 'Not chosen', {
    filterOption: offered(isOptionOffered, saved.visaCategoryId),
  }),
  { name: 'originHeading', label: 'Where the document was issued', kind: 'heading' },
  select('originCountryId', 'Country that issued the document', 'countries', 'Not chosen'),
  select('stateId', 'State that issued the document', 'states', 'Not chosen', {
    filterOption: (state, { originCountryId }) => state.countryId === originCountryId,
    showIf: ({ originCountryId }) => Boolean(originCountryId),
  }),
  select('cityId', 'City that issued the document', 'cities', 'Not chosen', {
    filterOption: (city, { stateId }) => city.stateId === stateId,
    showIf: ({ originCountryId, stateId }) => Boolean(originCountryId && stateId),
  }),
  { name: 'deliveryHeading', label: 'Delivery address', kind: 'heading' },
  select('deliveryCountryId', 'Delivery country', 'countries', 'Not chosen', {
    hint: 'Where the finished document is sent. This does not change the price.',
  }),
  select('deliveryStateId', 'Delivery state', 'states', 'Not chosen', {
    filterOption: (state, { deliveryCountryId }) => state.countryId === deliveryCountryId,
    showIf: ({ deliveryCountryId }) => Boolean(deliveryCountryId),
  }),
  { name: 'deliveryAddress', label: 'Address', kind: 'textarea', optional: true },
  { name: 'optionsHeading', label: 'Options', kind: 'heading' },
  {
    name: 'documentCount',
    label: 'Number of documents',
    inputMode: 'numeric',
    initial: 1,
  },
  select('processingOptionId', 'Speed', 'processingOptions', 'Lowest price', {
    filterOption: offered(isAvailable, saved.processingOptionId),
    showIf: ({ serviceId }) => Boolean(serviceId),
  }),
  select('translationOptionId', 'Translation', 'translationOptions', 'No translation', {
    filterOption: offered(isOptionOffered, saved.translationOptionId),
  }),
  {
    name: 'translationPages',
    label: 'Pages to translate',
    inputMode: 'numeric',
    showIf: ({ translationOptionId }) => Boolean(translationOptionId),
  },
];

/** answers: as they are saved. An enquiry may have none. */
export const toAnswerValues = (answers) =>
  Object.fromEntries((answers ?? []).map(({ fieldId, value }) => [fieldId, value]));

export const toApplicationValues = (application) => ({
  ...application,
  answers: toAnswerValues(application.answers),
});
