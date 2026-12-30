import { CALLING_CODES } from '../../constants/callingCodes.js';
import { optionsByField } from '../../utils/options.js';
import { startingChoices } from './priceDefaults.js';

const PLACES = ['countryId', 'originCountryId', 'stateId', 'cityId'];

/** The choices that decide which options and questions there are. */
export const placesOf = (choices) => Object.fromEntries(PLACES.map((key) => [key, choices[key]]));

const keepFrom = (choices) => (key, list) =>
  list.some(({ id }) => id === choices[key]) ? choices[key] : '';

/** Drops places the chosen service does not offer, such as a state chosen for another service. */
export function offeredPlaces(choices, lists) {
  const keep = keepFrom(choices);
  const stateId = keep('stateId', lists.states);
  return {
    ...choices,
    countryId: keep('countryId', lists.countries),
    originCountryId: keep('originCountryId', lists.originCountries),
    stateId,
    cityId: stateId && keep('cityId', lists.cities),
  };
}

/** Drops options that are not offered for the chosen places. */
export function offeredOptions(choices, { visaCategories = [], translationOptions = [] }) {
  const keep = keepFrom(choices);
  return {
    ...choices,
    visaCategoryId: keep('visaCategoryId', visaCategories),
    translationOptionId: keep('translationOptionId', translationOptions),
  };
}

/** The questions to ask, with the options that are left after the other answers. */
export function askedFields(fields, answers) {
  const offered = optionsByField(fields, { answers });
  return fields
    .map((field) => ({ ...field, options: offered.get(field.id) ?? [] }))
    .filter(({ type, options }) => type !== 'SELECT' || options.length > 0);
}

/** The answers to these questions, without options that are no longer offered. */
export const answersTo = (fields, answers) =>
  Object.fromEntries(
    fields
      .filter(({ id, type, options }) =>
        type === 'SELECT' ? options.some((option) => option.id === answers[id]) : answers[id],
      )
      .map(({ id }) => [id, answers[id]]),
  );

/** A number typed with its own country code is left as it is. */
export function fullPhone({ country, number }) {
  const typed = number.trim();
  if (!typed || typed.startsWith('+')) return typed;
  return `+${CALLING_CODES.find((item) => item.country === country).code} ${typed}`;
}

const REQUIRED = 'This is required';
const isEmpty = (value) => value === undefined || value === false || !String(value).trim();

const missingDetails = ({ name, email, phone }) => ({
  name: isEmpty(name) && REQUIRED,
  email: isEmpty(email)
    ? REQUIRED
    : !/^\S+@\S+\.\S+$/.test(email.trim()) && 'Enter a valid email address',
  phone: isEmpty(phone.number) && REQUIRED,
});

/**
 * Messages by field, for what is certainly missing. The server checks everything again. details is
 * left out where they are not asked.
 */
export function missingValues({ slug, details, choices, answers, lists, fields }) {
  const states = (lists?.states ?? []).filter(
    ({ countryId }) => !choices.originCountryId || countryId === choices.originCountryId,
  );
  const hasOrigins = lists?.originCountries.length > 1;
  const problems = {
    service: !slug && 'Choose a service',
    ...(details && missingDetails(details)),
    countryId:
      lists?.countries.length > 0 &&
      !choices.countryId &&
      'Choose where you will use the document',
    originCountryId:
      hasOrigins && !choices.originCountryId && 'Choose the country that issued the document',
    stateId:
      (!hasOrigins || choices.originCountryId) &&
      states.length > 0 &&
      !choices.stateId &&
      'Choose the state that issued the document',
    documentCount: isEmpty(choices.documentCount) && REQUIRED,
    translationPages:
      Boolean(choices.translationOptionId) &&
      !(Number(choices.translationPages) > 0) &&
      'Enter the number of pages',
    ...Object.fromEntries(
      fields
        .filter(({ id, isRequired }) => isRequired && isEmpty(answers[id]))
        .map(({ id }) => [`answers.${id}`, REQUIRED]),
    ),
  };
  return Object.fromEntries(Object.entries(problems).filter(([, message]) => message));
}

/** Whether two orders mean the same: { service, choices, answers }. */
export function isSameOrder(one, other) {
  const partsOf = ({ service, choices, answers }) =>
    JSON.stringify([
      service,
      // The number of pages means nothing without a translation.
      Object.keys(startingChoices())
        .filter((key) => key !== 'translationPages' || choices.translationOptionId)
        .map((key) => String(choices[key] ?? '')),
      Object.entries(answers)
        .filter(([, value]) => !isEmpty(value))
        .toSorted(([a], [b]) => a.localeCompare(b)),
    ]);
  return partsOf(one) === partsOf(other);
}

/**
 * Splits the messages of a refused request into those for a visible field and one for the form.
 * isShown(name) tells whether a field is on the screen.
 */
export function toErrors(error, isShown) {
  const problems = (error.details ?? []).map(({ field, message }) => [
    field.replace(/^body\./, ''),
    message,
  ]);
  const errors = Object.fromEntries(problems.filter(([name]) => isShown(name)));
  const other = problems.find(([name]) => !isShown(name));
  if (other || problems.length === 0) errors.form = other?.[1] ?? error.message;
  return errors;
}
