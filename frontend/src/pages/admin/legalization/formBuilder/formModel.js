import {
  AtSign,
  Calendar,
  CircleDot,
  ClipboardCheck,
  FileText,
  Flag,
  Hash,
  House,
  Image,
  ListChecks,
  MapPin,
  Phone,
  ScrollText,
  SquareCheck,
  SquareChevronDown,
  SquareStack,
  TextInitial,
  Type,
} from 'lucide-react';
import { isBlock, isFile, isMultiple } from '../../../../utils/formRules.js';
import { change, insertAt, move } from '../pageEditor/sectionList.js';

/*
 * Changes to the steps of a form. Nothing here changes its arguments. The settings are the same as in
 * the backend's forms.schema.js.
 */

export const FIELD_TYPES = Object.freeze([
  { id: 'TEXT', name: 'Text', hint: 'One line, such as a name', icon: Type },
  { id: 'TEXTAREA', name: 'Long text', hint: 'Several lines', icon: TextInitial },
  { id: 'EMAIL', name: 'Email', hint: 'An email address', icon: AtSign },
  { id: 'PHONE', name: 'Phone number', hint: 'With a list of country codes', icon: Phone },
  { id: 'NUMBER', name: 'Number', hint: 'With an optional smallest and largest', icon: Hash },
  { id: 'DATE', name: 'Date', hint: 'With a calendar', icon: Calendar },
  { id: 'SELECT', name: 'Dropdown', hint: 'One option from a group', icon: SquareChevronDown },
  { id: 'MULTI_SELECT', name: 'Multi-select dropdown', hint: 'Several options from a long list', icon: SquareStack },
  { id: 'RADIO', name: 'Radio buttons', hint: 'One option, with all of them visible', icon: CircleDot },
  { id: 'CHECKBOXES', name: 'Checkboxes', hint: 'Several options, with all of them visible', icon: ListChecks },
  { id: 'COUNTRY', name: 'Country', hint: 'One of your countries', icon: Flag },
  { id: 'STATE', name: 'State', hint: 'Can follow a country field', icon: MapPin },
  { id: 'ADDRESS', name: 'Address', hint: 'Street, city, state and country', icon: House },
  { id: 'DOCUMENT', name: 'Document upload', hint: 'PDF, Word or a scan', icon: FileText },
  { id: 'IMAGE', name: 'Image upload', hint: 'A photo or a signature', icon: Image },
  { id: 'CONSENT', name: 'Consent checkbox', hint: 'Something the customer agrees to', icon: SquareCheck },
  { id: 'ORDER', name: 'Service and choices', hint: 'The service, places, documents, speed and translation of the quote', icon: ScrollText },
  { id: 'REVIEW', name: 'Overview', hint: 'All answers and the price, before the form is sent', icon: ClipboardCheck },
]);
/** Types that make sense for another field. The parts of the application can be used once. */
export const typesToAdd = (steps) =>
  FIELD_TYPES.filter(
    (type) => !isBlock({ type: type.id }) || !allFields(steps).some((field) => field.type === type.id),
  );
export const QUESTION_TYPES = FIELD_TYPES.filter(({ id }) => !isBlock({ type: id }));
export const typeOf = (field) => FIELD_TYPES.find(({ id }) => id === field.type);

export const nameOfField = (field) => field.label.trim() || typeOf(field).name;
export const nameOfStep = (step, index) => step.title.trim() || `Step ${index + 1}`;

/** The API wants this form of ids. crypto.randomUUID is missing on addresses without https. */
export const newGuid = () =>
  crypto.randomUUID?.() ??
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (sign) =>
    (sign ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (sign / 4)))).toString(16),
  );

export const allFields = (steps) => steps.flatMap(({ fields }) => fields);

// --- New steps and fields ---

export const newStep = () => ({
  id: newGuid(),
  title: '',
  description: '',
  isEnabled: true,
  serviceIds: [],
  visibleWhen: null,
  fields: [],
});

const START = {
  DOCUMENT: { fileTypes: ['PDF', 'JPG', 'PNG'] },
  IMAGE: { fileTypes: ['JPG', 'PNG'] },
  CONSENT: { isRequired: true },
  ORDER: { label: 'Service and choices', key: 'service_and_choices' },
  REVIEW: { label: 'Check your application', key: 'review' },
};

export const newField = (type) => ({
  id: newGuid(),
  type,
  label: '',
  key: '',
  placeholder: '',
  helpText: '',
  defaultValue: isMultiple({ type }) ? [] : '',
  isRequired: false,
  width: 'FULL',
  min: '',
  max: '',
  format: 'ANY',
  mask: '',
  errorMessage: '',
  fileTypes: [],
  maxSizeMb: 0,
  optionListId: null,
  countryFieldId: null,
  hasAllPlaces: false,
  saveAs: '',
  visibleWhen: null,
  hiddenParts: [],
  partLabels: {},
  ...START[type],
});

const OPTION_TYPES = ['SELECT', 'MULTI_SELECT', 'RADIO', 'CHECKBOXES'];
/** The settings that still make sense when the type of a field changes. */
export function retyped(field, type) {
  const { id, label, key, placeholder, helpText, isRequired, width, visibleWhen, optionListId } = field;
  const keepsOptions = OPTION_TYPES.includes(field.type) && OPTION_TYPES.includes(type);
  return {
    ...newField(type),
    ...{ id, label, key, placeholder, helpText, isRequired, width, visibleWhen },
    ...(keepsOptions && { optionListId }),
    ...(isFile(field) && isFile({ type }) && { min: field.min, max: field.max, maxSizeMb: field.maxSizeMb }),
  };
}

// --- Keys: names for the answers that do not change with the label ---

/** "Date of birth" becomes date_of_birth. */
export const keyFrom = (label) =>
  label
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^[_\d]+/, '')
    .slice(0, 50)
    .replace(/_+$/, '');

/** Adds a number when another field has the key. */
export function freeKey(steps, wanted, ownId) {
  const base = wanted || 'field';
  const taken = new Set(allFields(steps).filter(({ id }) => id !== ownId).map(({ key }) => key));
  if (!taken.has(base)) return base;
  let number = 2;
  while (taken.has(`${base}_${number}`)) number += 1;
  return `${base}_${number}`;
}

// --- Changes ---

export const stepOf = (steps, fieldId) =>
  steps.find(({ fields }) => fields.some(({ id }) => id === fieldId));

const changeFields = (steps, stepId, update) =>
  steps.map((step) => (step.id === stepId ? { ...step, fields: update(step.fields) } : step));

export const changeStep = change;
export const moveStep = move;
export const changeField = (steps, id, values) =>
  changeFields(steps, stepOf(steps, id)?.id, (fields) => change(fields, id, values));
export const moveField = (steps, stepId, from, to) =>
  changeFields(steps, stepId, (fields) => move(fields, from, to));
export const addField = (steps, stepId, field, index = Infinity) =>
  changeFields(steps, stepId, (fields) => insertAt(fields, Math.min(index, fields.length), field));
export const removeField = (steps, id) =>
  changeFields(steps, stepOf(steps, id)?.id, (fields) => fields.filter((field) => field.id !== id));

/** The field goes to the end of the other step. */
export function moveToStep(steps, id, stepId) {
  const field = allFields(steps).find((item) => item.id === id);
  return addField(removeField(steps, id), stepId, field);
}

/** Each answer is saved in one place only, so the copy is not. */
const copyField = (field, key, id = newGuid()) => ({ ...structuredClone(field), id, key, saveAs: '' });

/** The copy comes right after the original. */
export function duplicateField(steps, id, copyId) {
  const { id: stepId, fields } = stepOf(steps, id);
  const index = fields.findIndex((field) => field.id === id);
  const copy = copyField(fields[index], freeKey(steps, fields[index].key), copyId);
  return addField(steps, stepId, copy, index + 1);
}

/** Conditions between the fields of the step are about the copies. Parts of the application are not copied. */
export function duplicateStep(steps, id, copyId = newGuid()) {
  const index = steps.findIndex((step) => step.id === id);
  const copy = structuredClone(steps[index]);
  const newIds = new Map(copy.fields.map((field) => [field.id, newGuid()]));
  const renew = (fieldId) => newIds.get(fieldId) ?? fieldId;
  const fields = [];
  for (const field of copy.fields.filter((item) => !isBlock(item))) {
    const key = freeKey([...steps, { fields }], field.key);
    fields.push({
      ...copyField(field, key, newIds.get(field.id)),
      countryFieldId: renew(field.countryFieldId),
      visibleWhen: field.visibleWhen && {
        ...field.visibleWhen,
        rules: field.visibleWhen.rules.map((rule) => ({ ...rule, fieldId: renew(rule.fieldId) })),
      },
    });
  }
  return insertAt(steps, index + 1, { ...copy, id: copyId, fields });
}

// --- Conditions ---

/** The fields that the condition of a step or field can use: those before it. */
export function fieldsBefore(steps, id) {
  const before = [];
  for (const step of steps) {
    if (step.id === id) return before;
    for (const field of step.fields) {
      if (field.id === id) return before;
      if (!isBlock(field)) before.push(field);
    }
  }
  return before;
}

const named = (names) => Object.entries(names).map(([id, name]) => ({ id, name }));
const OPERATORS = {
  text: named({ EQUALS: 'is', NOT_EQUALS: 'is not', FILLED: 'is filled in', EMPTY: 'is empty' }),
  many: named({ EQUALS: 'includes', NOT_EQUALS: 'does not include', FILLED: 'is filled in', EMPTY: 'is empty' }),
  number: named({ EQUALS: 'is', NOT_EQUALS: 'is not', GREATER: 'is more than', LESS: 'is less than', FILLED: 'is filled in', EMPTY: 'is empty' }),
  date: named({ EQUALS: 'is', NOT_EQUALS: 'is not', GREATER: 'is after', LESS: 'is before', FILLED: 'is filled in', EMPTY: 'is empty' }),
  tick: named({ FILLED: 'is ticked', EMPTY: 'is not ticked' }),
  file: named({ FILLED: 'is uploaded', EMPTY: 'is not uploaded' }),
  whole: named({ FILLED: 'is filled in', EMPTY: 'is empty' }),
};
const OPERATORS_OF = { NUMBER: 'number', DATE: 'date', CONSENT: 'tick', ADDRESS: 'whole' };

export function operatorsFor(field) {
  if (isFile(field)) return OPERATORS.file;
  if (isMultiple(field)) return OPERATORS.many;
  return OPERATORS[OPERATORS_OF[field.type] ?? 'text'];
}
export const needsValue = (operator) => !['FILLED', 'EMPTY'].includes(operator);

/** A rule about another field starts again, because the values differ. */
export const ruleAbout = (field) => ({
  fieldId: field?.id ?? '',
  operator: field ? operatorsFor(field)[0].id : 'EQUALS',
  value: '',
});
