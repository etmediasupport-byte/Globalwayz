import { CALLING_CODES, HOME_COUNTRY } from '../../constants/callingCodes.js';
import { isFile, isMultiple } from '../../utils/formRules.js';

const fieldsOf = (form) => form.steps.flatMap(({ fields }) => fields);

export function emptyValue(field) {
  if (isMultiple(field) || isFile(field)) return [];
  if (field.type === 'ADDRESS') return {};
  return field.type === 'CONSENT' ? false : '';
}

/** Whether a value can be shown in a field, whose type may have changed since it was entered. */
function fits(field, value) {
  const empty = emptyValue(field);
  return (
    value !== null && typeof value === typeof empty && Array.isArray(value) === Array.isArray(empty)
  );
}

/** What is entered already: in the draft, then in the saved form, then the default values. */
export function startingValues(form, entered = {}) {
  const isSaved = Object.keys(form.values).length > 0;
  return Object.fromEntries(
    fieldsOf(form).map((field) => {
      const { id, isFixed, defaultValue } = field;
      const known = isFixed
        ? [defaultValue]
        : [entered[id], form.values[id], ...(isSaved ? [] : [defaultValue])];
      return [id, known.find((value) => fits(field, value)) ?? emptyValue(field)];
    }),
  );
}

/** Today where the customer is, such as 2026-12-31. */
export function today() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

// --- Phone numbers are saved as one text: "+91 98765 43210" ---

const CODES = new Set(CALLING_CODES.map(({ code }) => code));
/** For codes that several countries share. */
const MAIN_COUNTRY = { 1: 'US', 7: 'RU', 39: 'IT', 44: 'GB', 47: 'NO', 61: 'AU', 212: 'MA', 262: 'RE', 358: 'FI', 590: 'GP', 599: 'CW' };

/** Splits such a text into { country, number } for PhoneField. */
export function splitPhone(text) {
  const [, digits] = /^\+(\d+)/.exec(text) ?? [];
  // No calling code is the start of another one.
  const code = digits && [1, 2, 3].map((length) => digits.slice(0, length)).find((start) => CODES.has(start));
  if (!code) return { country: HOME_COUNTRY, number: text };
  return {
    country: MAIN_COUNTRY[code] ?? CALLING_CODES.find((item) => item.code === code).country,
    number: text.slice(1 + code.length).trim(),
  };
}
