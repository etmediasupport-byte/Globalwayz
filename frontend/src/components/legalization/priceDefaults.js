const NO_CHOICES = {
  originCountryId: '',
  stateId: '',
  cityId: '',
  countryId: '',
  visaCategoryId: '',
  processingOptionId: '',
  translationOptionId: '',
  translationPages: '1',
  documentCount: '1',
};

/** What the calculator starts with. initial: the places of the page, when it has them. */
export const startingChoices = (initial = {}) => ({
  ...NO_CHOICES,
  ...Object.fromEntries(Object.entries(initial).filter(([, value]) => value)),
});
