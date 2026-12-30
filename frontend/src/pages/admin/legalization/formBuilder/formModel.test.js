import { expect, it } from 'vitest';
import {
  addField,
  allFields,
  duplicateField,
  duplicateStep,
  fieldsBefore,
  freeKey,
  keyFrom,
  moveToStep,
  newField,
  newGuid,
  newStep,
  retyped,
} from './formModel.js';

const field = (type, key, extra) => ({ ...newField(type), label: key, key, ...extra });
const about = ({ id }) => ({ match: 'ALL', rules: [{ fieldId: id, operator: 'FILLED', value: '' }] });

const outside = field('COUNTRY', 'home');
const country = field('COUNTRY', 'country', { visibleWhen: about(outside) });
const state = field('STATE', 'state', { countryFieldId: country.id, visibleWhen: about(country) });
const name = field('TEXT', 'name', { saveAs: 'NAME' });
const first = { ...newStep(), fields: [outside] };
const second = { ...newStep(), fields: [country, state, name] };
const STEPS = [first, second];

it('makes keys from labels', () => {
  expect(keyFrom('Date of birth')).toBe('date_of_birth');
  expect(keyFrom("Père's 2nd name?")).toBe('peres_2nd_name');
  expect(keyFrom('10th marks')).toBe('th_marks');
  expect(freeKey(STEPS, keyFrom('പേര്'))).toBe('field');
  expect(freeKey(STEPS, 'state')).toBe('state_2');
  expect(freeKey(STEPS, 'state', state.id)).toBe('state');
});

it('copies a step with its own ids, keys and conditions', () => {
  const [, original, copy] = duplicateStep(STEPS, second.id);
  const [country2, state2, name2] = copy.fields;
  expect(original).toEqual(second);
  expect(new Set(allFields([original, copy]).map(({ id }) => id)).size).toBe(6);
  expect(copy.fields.map(({ key }) => key)).toEqual(['country_2', 'state_2', 'name_2']);
  expect(state2.countryFieldId).toBe(country2.id);
  expect(state2.visibleWhen.rules[0].fieldId).toBe(country2.id);
  expect(country2.visibleWhen.rules[0].fieldId).toBe(outside.id);
  expect(name2.saveAs).toBe('');
});

it('copies and moves fields', () => {
  const copied = duplicateField(STEPS, country.id, 'copy');
  expect(copied[1].fields.map(({ id }) => id)).toEqual([country.id, 'copy', state.id, name.id]);
  const moved = moveToStep(STEPS, state.id, first.id);
  expect(moved.map(({ fields }) => fields.length)).toEqual([2, 2]);
  expect(addField(STEPS, first.id, name, 0)[0].fields[0]).toBe(name);
});

it('offers only earlier fields to conditions', () => {
  const keys = (id) => fieldsBefore(STEPS, id).map(({ key }) => key);
  expect(keys(second.id)).toEqual(['home']);
  expect(keys(state.id)).toEqual(['home', 'country']);
});

it('keeps what fits when the type changes', () => {
  const choice = field('SELECT', 'x', { optionListId: 'list', defaultValue: 'a', isRequired: true });
  expect(retyped(choice, 'CHECKBOXES')).toMatchObject({ optionListId: 'list', defaultValue: [], isRequired: true });
  expect(retyped(choice, 'TEXT')).toMatchObject({ optionListId: null, defaultValue: '', key: 'x' });
});

it('makes ids also without https', () => {
  const { randomUUID } = crypto;
  Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true, writable: true });
  expect(newGuid()).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  Object.defineProperty(crypto, 'randomUUID', { value: randomUUID, configurable: true, writable: true });
});
