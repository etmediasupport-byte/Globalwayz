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
  fields.map(({ id, serviceId, type, label, helpText, isRequired, options }) => ({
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
    showIf: (values) => !serviceId || serviceId === values.serviceId,
  }));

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
  select('countryId', 'Country where the document will be used', 'countries', 'Not chosen'),
  select('visaCategoryId', 'Visa category', 'visaCategories', 'Not chosen'),
  select('stateId', 'State that issued the document', 'states', 'Not chosen'),
  select('cityId', 'City', 'cities', 'Not chosen', {
    filterOption: (city, { stateId }) => city.stateId === stateId,
    showIf: ({ stateId }) => Boolean(stateId),
  }),
  select('processingTimeId', 'Speed', 'processingTimes', 'Lowest price', {
    filterOption: (time, { serviceId, countryId }) =>
      time.serviceId === serviceId && (!time.countryId || time.countryId === countryId),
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
