/*
 * What a form shows and accepts while it is filled in.
 *
 * backend/src/modules/legalization/forms.rules.js and frontend/src/utils/formRules.js are the same
 * file, so that the browser and the server always agree. A test compares them: change both.
 */

const CHOICE_TYPES = ['SELECT', 'RADIO', 'MULTI_SELECT', 'CHECKBOXES'];
export const isChoice = ({ type }) => CHOICE_TYPES.includes(type);
export const isMultiple = ({ type }) => type === 'MULTI_SELECT' || type === 'CHECKBOXES';
/** Parts of the application that are no questions: the choices of the quote, and the overview. */
export const isBlock = ({ type }) => type === 'ORDER' || type === 'REVIEW';
export const isFile = ({ type }) => type === 'DOCUMENT' || type === 'IMAGE';

export const ADDRESS_LIMITS = Object.freeze({
  line1: 120,
  line2: 120,
  city: 80,
  region: 80,
  postalCode: 20,
});

export function isFilled(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.values(value).some(isFilled);
  if (value === undefined || value === null || value === false) return false;
  return String(value).trim() !== '';
}

// --- Conditions ---

function compare(value, other) {
  const [a, b] = [Number(value), Number(other)];
  if (!Number.isNaN(a) && !Number.isNaN(b)) return a - b;
  // Dates are written as 2026-12-31, so their order is also the order of the texts.
  return String(value) < String(other) ? -1 : Number(String(value) !== String(other));
}

const is = (value, other) =>
  Array.isArray(value) ? value.includes(other) : isFilled(value) && String(value).trim() === other;

const OPERATORS = {
  FILLED: (value) => isFilled(value),
  EMPTY: (value) => !isFilled(value),
  EQUALS: is,
  NOT_EQUALS: (value, other) => !is(value, other),
  GREATER: (value, other) => isFilled(value) && compare(value, other) > 0,
  LESS: (value, other) => isFilled(value) && compare(value, other) < 0,
};

/** condition: { match: ALL | ANY, rules: [{ fieldId, operator, value }] }, or null. */
export function isMet(condition, values) {
  if (!condition || condition.rules.length === 0) return true;
  const results = condition.rules.map(({ fieldId, operator, value }) =>
    OPERATORS[operator](values[fieldId], value),
  );
  return condition.match === 'ANY' ? results.some(Boolean) : results.every(Boolean);
}

// --- What is shown ---

/** Places are offered when they are active, when the field offers all of them, or once chosen. */
function offeredPlaces(field, list) {
  const saved = new Map((field.saved ?? []).map(({ id, label }) => [id, label]));
  return list
    .filter(({ id, isActive }) => isActive || field.hasAllPlaces || saved.has(id))
    .map((place) => ({ ...place, label: saved.get(place.id) ?? place.name }));
}

function choicesOf(field, chosen) {
  const saved = new Map((field.saved ?? []).map((option) => [option.id, option]));
  const isOffered = ({ id, dependsOn }) =>
    saved.has(id) || !dependsOn?.length || dependsOn.some((key) => chosen.has(key));
  const listed = field.options.filter(isOffered).map((option) => ({
    ...option,
    label: saved.get(option.id)?.label ?? option.label,
  }));
  const isListed = (id) => listed.some((option) => option.id === id);
  return [...listed, ...[...saved.values()].filter(({ id }) => !isListed(id))];
}

/** The options of a field, or null when it is not a field to choose from. */
function optionsOf(field, values, chosen, { countries = [], states = [] }) {
  if (isChoice(field)) return choicesOf(field, chosen);
  if (field.type === 'COUNTRY') return offeredPlaces(field, countries);
  if (field.type !== 'STATE') return null;
  const { countryFieldId } = field;
  return offeredPlaces(
    field,
    countryFieldId ? states.filter((state) => state.countryId === values[countryFieldId]) : states,
  );
}

function withoutOthers(field, value, options) {
  const isOffered = (id) => options.some((option) => option.id === id);
  if (isMultiple(field)) return Array.isArray(value) ? value.filter(isOffered) : [];
  return isOffered(value) ? value : '';
}

/**
 * Applies the conditions and the dependencies between options to what was filled in. Conditions only
 * use earlier fields, so going through the form once is enough.
 *
 * form: { steps, countries, states, fixedOptionIds }. values: by field id.
 * Returns { steps, values }: the visible steps with their visible fields and the options left in
 * them, and the values that count. Fields without anything to choose are left out.
 */
export function arrangeForm(form, values) {
  const current = {};
  const chosen = new Set(form.fixedOptionIds);
  const steps = [];
  for (const step of form.steps) {
    if (!isMet(step.visibleWhen, current)) continue;
    const fields = [];
    for (const field of step.fields) {
      if (!isMet(field.visibleWhen, current)) continue;
      if (isBlock(field)) {
        fields.push(field);
        continue;
      }
      const options = optionsOf(field, current, chosen, form);
      if (options?.length === 0) continue;
      const given = values[field.id];
      const value = options ? withoutOthers(field, given, options) : given;
      if (isFilled(value)) {
        current[field.id] = value;
        if (isChoice(field)) [value].flat().forEach((id) => chosen.add(id));
      }
      fields.push(options ? { ...field, options } : field);
    }
    if (fields.length > 0) steps.push({ ...step, fields });
  }
  return { steps, values: current };
}

// --- Checks ---

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NUMBER = /^-?\d{1,15}(\.\d{1,6})?$/;
const FORMATS = {
  LETTERS: [/^[\p{L}\p{M}\s.'’-]+$/u, 'Use letters only'],
  DIGITS: [/^\d+$/, 'Use digits only'],
  LETTERS_DIGITS: [/^[\p{L}\p{M}\d]+$/u, 'Use letters and digits only'],
};
const MASK = { A: /[A-Za-z]/, 9: /\d/, '*': /[A-Za-z\d]/ };

/** mask: A is a letter, 9 a digit and * either. Everything else must be the same. */
export const fitsMask = (value, mask) =>
  value.length === mask.length &&
  [...mask].every((sign, index) =>
    MASK[sign] ? MASK[sign].test(value[index]) : sign === value[index],
  );

/** Something that fits: A9999999 becomes A1234567. */
function exampleOf(mask) {
  let [letters, digits] = [0, 0];
  const letter = () => String.fromCharCode(65 + (letters++ % 26));
  const digit = () => String(++digits % 10);
  return mask.replace(/[A9*]/g, (sign) => (sign === '9' ? digit() : letter()));
}

export const isDate = (value) =>
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

/** The limit of a date field. TODAY is the day the form is filled in. */
export const toDay = (limit, today) => (limit === 'TODAY' ? today : limit);

const hasLimit = (limit) => limit !== null && limit !== undefined && limit !== '';

function textProblem({ type, min, max, format, mask, saveAs }, value) {
  const longest = saveAs === 'NAME' ? 120 : type === 'TEXTAREA' ? 5000 : 500;
  if (hasLimit(min) && value.length < Number(min)) return `Write at least ${min} characters`;
  const most = hasLimit(max) ? Math.min(Number(max), longest) : longest;
  if (value.length > most) return `Write at most ${most} characters`;
  if (format === 'CUSTOM') return fitsMask(value, mask) ? null : `Write it like ${exampleOf(mask)}`;
  const [pattern, message] = FORMATS[format] ?? [];
  return !pattern || pattern.test(value) ? null : message;
}

function numberProblem({ min, max }, value) {
  if (!NUMBER.test(value)) return 'Enter a number';
  if (hasLimit(min) && Number(value) < Number(min)) return `Enter ${min} or more`;
  if (hasLimit(max) && Number(value) > Number(max)) return `Enter ${max} or less`;
  return null;
}

function dateProblem(field, value, today) {
  if (!isDate(value)) return 'Enter a date';
  const [min, max] = [toDay(field.min, today), toDay(field.max, today)];
  const show = (day) => (day === today ? 'today' : day.split('-').reverse().join('-'));
  if (hasLimit(min) && value < min) return `Choose ${show(min)} or later`;
  if (hasLimit(max) && value > max) return `Choose ${show(max)} or earlier`;
  return null;
}

function countProblem({ min, max }, { length }, noun) {
  if (hasLimit(min) && length < Number(min)) return `Choose at least ${min} ${noun}`;
  if (hasLimit(max) && length > Number(max)) return `Choose at most ${max} ${noun}`;
  return null;
}

function addressProblems(value) {
  const needed = [
    ['line1', 'Enter the first address line'],
    ['city', 'Enter the city'],
    ['countryId', 'Choose the country'],
  ];
  return [
    ...needed.filter(([part]) => !isFilled(value[part])).map(([part, text]) => [`.${part}`, text]),
    ...Object.entries(ADDRESS_LIMITS)
      .filter(([part, limit]) => (value[part] ?? '').length > limit)
      .map(([part, limit]) => [`.${part}`, `Write at most ${limit} characters`]),
  ];
}

const isText = (value) => typeof value === 'string';
/** Whether a value is the kind of thing the field asks for. Forms always send this. */
function hasShape(field, value) {
  if (isMultiple(field) || isFile(field)) return Array.isArray(value) && value.every(isText);
  if (field.type === 'CONSENT') return value === true;
  if (field.type === 'ADDRESS') {
    return typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(isText);
  }
  return isText(value);
}

/**
 * What is wrong with a value of arrangeForm, as [part, message] pairs. part is empty, or for an
 * address the part such as ".city". today: such as 2026-12-31.
 */
export function problemsOf(field, value, today) {
  const { type } = field;
  if (!isFilled(value)) {
    if (!field.isRequired) return [];
    return [['', type === 'CONSENT' ? 'Tick this to continue' : 'This is required']];
  }
  if (!hasShape(field, value)) return [['', 'Answer this again']];
  if (type === 'ADDRESS') return addressProblems(value);

  const text = isText(value) ? value.trim() : value;
  if (type === 'EMAIL') {
    return EMAIL.test(text) && text.length <= 191 ? [] : [['', 'Enter a valid email address']];
  }
  if (type === 'PHONE') {
    return /^\+[\d\s()-]{6,30}$/.test(text)
      ? []
      : [['', 'Enter a valid phone number for the chosen country code']];
  }
  let problem = null;
  if (type === 'TEXT' || type === 'TEXTAREA') problem = textProblem(field, text);
  if (type === 'NUMBER') problem = numberProblem(field, text);
  if (type === 'DATE') problem = dateProblem(field, text, today);
  if (isMultiple(field)) problem = countProblem(field, value, 'options');
  if (isFile(field)) problem = countProblem({ ...field, max: field.max || '1' }, value, 'files');
  return problem ? [['', field.errorMessage || problem]] : [];
}
