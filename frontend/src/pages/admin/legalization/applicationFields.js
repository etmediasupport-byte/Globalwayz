import { isClosest } from '../../../utils/places.js';

const INPUTS = {
  TEXT: {},
  TEXTAREA: { kind: 'textarea' },
  NUMBER: { inputMode: 'decimal' },
  EMAIL: { inputType: 'email' },
  PHONE: { inputType: 'tel' },
  DATE: { inputType: 'date' },
  CHECKBOX: { kind: 'checkbox' },
  SELECT: { kind: 'select' },
};

/** Turns fields made in the form builder into RecordForm fields. */
export const toAnswerFields = (fields) =>
  fields.map((field) => toAnswerField(field, fields));

function toAnswerField(field, fields) {
  const { id, serviceId, type, label, helpText, isRequired, options } = field;
  const sameService = fields.filter((other) => other.serviceId === serviceId);
  return {
    ...(type === 'FILE'
      ? // Shown so the form is complete, but files cannot be sent until uploads are built.
        { hint: 'File uploads are not available yet.', isDisabled: true }
      : { hint: helpText }),
    ...INPUTS[type],
    name: `answers.${id}`,
    label,
    optional: !isRequired,
    ...(type === 'SELECT' && {
      options: options.map((option) => ({ id: option.id, name: option.label })),
    }),
    // A service's own fields can be replaced by those of a destination or issuing place.
    showIf: (values) =>
      !serviceId || (serviceId === values.serviceId && isClosest(field, sameService, values)),
  };
}

/** Whether the service offers a processing option there: its most specific change decides. */
function isAvailable({ isForAllServices, times }, values) {
  const own = times.filter(({ serviceId }) => serviceId === values.serviceId);
  return own.find((time) => isClosest(time, own, values))?.isAvailable ?? isForAllServices;
}

const select = (name, label, options, emptyLabel, extra) => ({
  name,
  label,
  kind: 'select',
  options,
  emptyLabel,
  ...extra,
});

export const APPLICATION_FIELDS = [
  { name: 'customerName', label: 'Customer name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone', inputType: 'tel', optional: true },
  select('serviceId', 'Service', 'services'),
  { name: 'destinationHeading', label: 'Destination', kind: 'heading' },
  select('countryId', 'Country where the document will be used', 'countries', 'Not chosen'),
  select('visaCategoryId', 'Visa category', 'visaCategories', 'Not chosen'),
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
    filterOption: (option, values) =>
      option.id === values.processingOptionId || (option.isActive && isAvailable(option, values)),
    showIf: ({ serviceId }) => Boolean(serviceId),
  }),
  select('translationOptionId', 'Translation', 'translationOptions', 'No translation'),
  {
    name: 'translationPages',
    label: 'Pages to translate',
    inputMode: 'numeric',
    showIf: ({ translationOptionId }) => Boolean(translationOptionId),
  },
];

export const toApplicationValues = (application) => ({
  ...application,
  answers: Object.fromEntries(application.answers.map(({ fieldId, value }) => [fieldId, value])),
});
