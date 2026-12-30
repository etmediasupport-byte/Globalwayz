import { isDeepStrictEqual } from 'node:util';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import {
  arrangeForm,
  isBlock,
  isChoice,
  isFile,
  isFilled,
  isMultiple,
  problemsOf,
} from './forms.rules.js';
import { stepsFor } from './forms.published.js';
import * as repository from './forms.repository.js';
import { optionListIdsIn } from './forms.schema.js';
import { hasFee, toFieldOptions } from './legalization.options.js';

const optionsIn = (answers) => (answers ?? []).filter(({ type }) => type === 'SELECT');

/** A saved answer as the form sends it. */
const toValue = (answer) => (isFile(answer) ? answer.value.map(({ id }) => id) : answer.value);

const savedOptions = ({ value, text }, field) =>
  isMultiple(field)
    ? value.map((id, index) => ({ id, label: text.split('\n')[index] }))
    : [{ id: value, label: text }];

/**
 * Prepares the steps of a form for one customer: with the options for their service and places, and
 * what is known already filled in.
 *
 * choices:   { serviceId, countryId, originCountryId, stateId }
 * quoted:    answers given to the quote calculator
 * known:     { NAME, EMAIL, PHONE } for fields that are saved as these
 * saved:     answers given in this form before
 *
 * isStaff:   leaves out the parts that staff change in the application itself
 *
 * A question that the quote already answered with an option that costs extra is marked isFixed. Its
 * answer is changed together with the quote.
 */
export async function prepareForm(
  version,
  { choices, quoted = [], known = {}, saved = [], isStaff = false },
) {
  const before = new Map(saved.map((answer) => [answer.fieldId, answer]));
  const steps = stepsFor(version.steps, choices.serviceId, before).map((step) => ({
    ...step,
    fields: step.fields.filter((field) => !isStaff || !isBlock(field)),
  }));
  const fields = steps.flatMap((step) => step.fields);
  const needsPlaces = fields.some(({ type }) => ['COUNTRY', 'STATE', 'ADDRESS'].includes(type));
  const [lists, places] = await Promise.all([
    repository.findOptionLists(optionListIdsIn(steps)),
    needsPlaces ? repository.findAllPlaces() : { countries: [], states: [] },
  ]);

  const prepareChoice = (field) => {
    const list = lists.find(({ id }) => id === field.optionListId);
    const all = list ? toFieldOptions(list, choices) : [];
    const answer = optionsIn(quoted).find(({ value }) => all.some(({ id }) => id === value));
    const asValue = (id) => (isMultiple(field) ? [id] : id);
    const isPriced = all.some(hasFee);
    const old = before.get(field.id);
    const kept = old ? savedOptions(old, field) : [];
    const isKept = ({ id }) => kept.some((option) => option.id === id);
    const isFixed = Boolean(isPriced && answer && !old);
    return {
      ...field,
      isFixed,
      options: all
        .filter((option) => isKept(option) || !isFixed || option.id === answer.value),
      saved: kept,
      ...(answer && !old && { defaultValue: asValue(answer.value) }),
    };
  };
  const prepare = (field) => {
    if (isChoice(field)) return prepareChoice(field);
    const old = before.get(field.id);
    if (['COUNTRY', 'STATE'].includes(field.type) && old) {
      return { ...field, saved: [{ id: old.value, label: old.text }] };
    }
    return known[field.saveAs] ? { ...field, defaultValue: known[field.saveAs] } : field;
  };
  return {
    versionId: version.id,
    steps: steps.map((step) => ({ ...step, fields: step.fields.map(prepare) })),
    ...places,
    // Options of the form can depend on those chosen for the quote.
    fixedOptionIds: optionsIn(quoted).map(({ value }) => value),
    values: Object.fromEntries(saved.map((answer) => [answer.fieldId, toValue(answer)])),
  };
}

const today = () => new Date().toISOString().slice(0, 10);
/** The day it already is somewhere, so that nobody's own today is refused. */
const DAY_MS = 24 * 60 * 60 * 1000;
const isNearToday = (value) => Math.abs(Date.parse(value) - Date.parse(today())) <= DAY_MS;

function findProblems(field, value) {
  const problems = problemsOf(field, value, today());
  const usesToday = field.type === 'DATE' && [field.min, field.max].includes('TODAY');
  if (problems.length > 0 && usesToday && isNearToday(value))
    return problemsOf(field, value, value);
  return problems;
}

/** The parts of a saved answer that depend on the type of the field. */
function describe(field, value, { countries, states, files }) {
  const { type, options } = field;
  if (options) {
    const chosen = [value].flat().map((id) => options.find((option) => option.id === id));
    const codes = chosen.map((option) => option.value ?? null);
    return {
      value,
      text: chosen.map(({ label }) => label).join('\n'),
      ...(isChoice(field) && { code: isMultiple(field) ? codes : codes[0] }),
      ...(chosen.some(hasFee) && { isPriced: true }),
    };
  }
  if (isFile(field)) {
    const chosen = value.map((id) => files.get(id));
    return {
      value: chosen.map(({ id, name, size }) => ({ id, name, size })),
      text: chosen.map(({ name }) => name).join('\n'),
    };
  }
  if (type === 'ADDRESS') {
    const country = countries.find(({ id }) => id === value.countryId);
    const state = states.find(({ id }) => id === value.stateId);
    const lines = [
      value.line1,
      value.line2,
      [value.city, value.postalCode].filter(Boolean).join(' '),
      state?.name ?? value.region,
      country.name,
    ];
    return { value, text: lines.filter(Boolean).join('\n') };
  }
  if (type === 'CONSENT') return { value: true, text: 'Yes' };
  return { value: type === 'EMAIL' ? value.toLowerCase() : value };
}

const trimmed = (value) => {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, part.trim()]));
  }
  return value;
};

/**
 * Checks answers against a prepared form. Resolves to { saved, problems }.
 * previous: answers saved before. One that did not change is kept exactly as it was.
 * owners:   where uploaded files may come from, such as [{ enquiryId }]
 */
export async function checkForm(form, answers, { previous = [], owners }) {
  const allFields = form.steps.flatMap((step) => step.fields);
  const given = {
    ...answers,
    ...Object.fromEntries(
      allFields.filter(({ isFixed }) => isFixed).map(({ id, defaultValue }) => [id, defaultValue]),
    ),
  };
  const { steps, values } = arrangeForm(form, given);
  const before = new Map(previous.map((answer) => [answer.fieldId, answer]));
  const fileIds = steps
    .flatMap((step) => step.fields.filter(isFile))
    .flatMap(({ id }) => (Array.isArray(values[id]) ? values[id].map(String) : []));
  const files = new Map(
    (fileIds.length > 0 ? await repository.findFiles(fileIds, owners) : []).map((file) => [
      file.id,
      file,
    ]),
  );
  const saved = [];
  const problems = [];

  for (const step of steps) {
    for (const field of step.fields.filter((item) => !isBlock(item))) {
      const fail = (message, part = '') =>
        problems.push({ field: `body.answers.${field.id}${part}`, message });
      const old = before.get(field.id);
      if (old && isDeepStrictEqual(toValue(old), given[field.id])) {
        saved.push(old);
        continue;
      }
      let value = trimmed(values[field.id]);
      // Something was chosen that is not offered.
      const isShort =
        field.options &&
        [given[field.id]].flat().filter(isFilled).length !== [value].flat().filter(isFilled).length;
      if (isShort) {
        fail('Choose an item from the list');
        continue;
      }
      const found = findProblems(field, value);
      if (found.length > 0) {
        found.forEach(([part, message]) => fail(message, part));
        continue;
      }
      if (!isFilled(value)) continue;
      if (field.type === 'PHONE') {
        const number = parsePhoneNumberFromString(value);
        if (!number?.isValid()) {
          fail('Enter a valid phone number for the chosen country code');
          continue;
        }
        value = number.number;
      }
      if (isFile(field)) {
        value = [...new Set(value)];
        if (value.some((id) => files.get(id)?.fieldId !== field.id)) {
          fail('Upload this again');
          continue;
        }
      }
      if (field.type === 'ADDRESS') {
        const isOffered = ({ isActive }) => isActive || field.hasAllPlaces;
        const country = form.countries.find(({ id }) => id === value.countryId);
        const state = form.states.find(({ id }) => id === value.stateId);
        if (!country || !isOffered(country)) {
          fail('Choose the country', '.countryId');
          continue;
        }
        if (value.stateId && state?.countryId !== country.id) {
          fail('Choose the state', '.stateId');
          continue;
        }
      }
      saved.push({
        fieldId: field.id,
        key: field.key,
        step: step.title,
        type: field.type,
        label: field.label,
        ...describe(field, value, { ...form, files }),
        ...(field.saveAs && { saveAs: field.saveAs }),
      });
    }
  }
  return { saved, problems };
}

export const fileIdsIn = (answers) =>
  answers.filter(isFile).flatMap(({ value }) => value.map(({ id }) => id));

/** Options chosen in a form that can cost extra. Those of the quote are in its own answers. */
export const pricedOptionIds = (answers) =>
  (answers ?? []).filter((answer) => answer.isPriced).flatMap(({ value }) => value);

/** The columns of the application that answers are also saved in. Unchanged answers are left out. */
export function applicationDetails(answers, previous = []) {
  const isNew = (answer) => !previous.includes(answer);
  const find = (key) => answers.find((answer) => answer.saveAs === key && isNew(answer));
  const [name, email, phone, delivery] = ['NAME', 'EMAIL', 'PHONE', 'DELIVERY'].map(find);
  const details = {
    ...(name && { customerName: name.value }),
    ...(email && { email: email.value }),
    ...(phone && { phone: phone.value }),
  };
  if (delivery) {
    const { line1, line2, city, postalCode, region, stateId, countryId } = delivery.value;
    details.deliveryAddress = [line1, line2, [city, postalCode].filter(Boolean).join(' '), region]
      .filter(Boolean)
      .join('\n');
    details.deliveryStateId = stateId || null;
    details.deliveryCountryId = countryId;
  }
  return details;
}
