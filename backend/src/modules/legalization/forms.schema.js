import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { isBlock, isChoice, isDate, isFile, isMultiple } from './forms.rules.js';

/*
 * The steps and fields of a form. A draft may be incomplete, because it is saved while someone works
 * on it. Everything must be right before it can be published: see assertPublishable.
 */

export const FORM_FIELD_TYPES = [
  'TEXT',
  'EMAIL',
  'PHONE',
  'NUMBER',
  'DATE',
  'SELECT',
  'MULTI_SELECT',
  'RADIO',
  'CHECKBOXES',
  'TEXTAREA',
  'COUNTRY',
  'STATE',
  'ADDRESS',
  'DOCUMENT',
  'IMAGE',
  'CONSENT',
  // Not questions: see isBlock.
  'ORDER',
  'REVIEW',
];
/** What an admin can leave out of or rename in ORDER. The price needs the rest. */
const ORDER_PARTS = [
  'service',
  'countryId',
  'originCountryId',
  'stateId',
  'cityId',
  'visaCategoryId',
  'documentCount',
  'processingOptionId',
  'translationOptionId',
  'translationPages',
];
const OPTIONAL_PARTS = ['cityId', 'visaCategoryId', 'translationOptionId'];
export const FILE_TYPES = {
  DOCUMENT: ['PDF', 'JPG', 'PNG', 'WEBP', 'DOCX'],
  IMAGE: ['JPG', 'PNG', 'WEBP'],
};
/** Which type of field can fill in a part of the application itself. */
const SAVE_AS = { NAME: 'TEXT', EMAIL: 'EMAIL', PHONE: 'PHONE', DELIVERY: 'ADDRESS' };

// Far above any real form. They only keep a request from overloading the server.
const MAX_STEPS = 200;
const MAX_FIELDS = 500;

const line = (max) => z.string().trim().max(max).default('');
const idOrNone = z.guid().nullable().default(null);

const condition = z
  .object({
    match: z.enum(['ALL', 'ANY']),
    rules: z
      .array(
        z.object({
          fieldId: z.union([z.guid(), z.literal('')]),
          operator: z.enum(['EQUALS', 'NOT_EQUALS', 'FILLED', 'EMPTY', 'GREATER', 'LESS']),
          value: line(200),
        }),
      )
      .max(50),
  })
  .nullable()
  .default(null);

const field = z.object({
  id: z.guid(),
  type: z.enum(FORM_FIELD_TYPES),
  label: line(500),
  key: line(60),
  placeholder: line(150),
  helpText: line(500),
  // Text, or the ids of options.
  defaultValue: z.union([z.string().max(5000), z.array(z.guid()).max(100)]).default(''),
  isRequired: z.boolean().default(false),
  width: z.enum(['FULL', 'HALF', 'THIRD']).default('FULL'),
  // For texts the length, for numbers and dates the value, for lists and files how many.
  min: line(20),
  max: line(20),
  format: z.enum(['ANY', 'LETTERS', 'DIGITS', 'LETTERS_DIGITS', 'CUSTOM']).default('ANY'),
  mask: line(60),
  errorMessage: line(200),
  fileTypes: z.array(z.enum(FILE_TYPES.DOCUMENT)).max(10).default([]),
  maxSizeMb: z.coerce.number().min(0).max(1000).default(0),
  optionListId: idOrNone,
  // For a state, the earlier field with its country.
  countryFieldId: idOrNone,
  hasAllPlaces: z.boolean().default(false),
  saveAs: z.enum(['', ...Object.keys(SAVE_AS)]).default(''),
  visibleWhen: condition,
  // Only for ORDER.
  hiddenParts: z.array(z.enum(OPTIONAL_PARTS)).max(OPTIONAL_PARTS.length).default([]),
  partLabels: z.partialRecord(z.enum(ORDER_PARTS), line(150)).default({}),
});

export const stepsSchema = z
  .array(
    z.object({
      id: z.guid(),
      title: line(150),
      description: line(1000),
      // A step can be prepared and turned on later, for all services or some.
      isEnabled: z.boolean().default(true),
      serviceIds: z.array(z.guid()).max(500).default([]),
      visibleWhen: condition,
      fields: z.array(field).max(MAX_FIELDS),
    }),
  )
  .max(MAX_STEPS)
  .refine((steps) => steps.reduce((sum, { fields }) => sum + fields.length, 0) <= MAX_FIELDS, {
    message: `A form can have up to ${MAX_FIELDS} fields`,
  });

const isWhole = (value) => /^\d{1,6}$/.test(value);
const isNumber = (value) => /^-?\d{1,15}(\.\d{1,6})?$/.test(value);

function limitProblem({ type, min, max }) {
  const limits = [min, max].filter(Boolean);
  if (type === 'DATE') {
    if (!limits.every((limit) => limit === 'TODAY' || isDate(limit)))
      return 'Choose the dates again';
    const days = limits.filter((limit) => limit !== 'TODAY');
    return days.length === 2 && days[0] > days[1] ? 'The last day is before the first' : null;
  }
  if (!limits.every(type === 'NUMBER' ? isNumber : isWhole)) return 'Write the limits as numbers';
  return limits.length === 2 && Number(min) > Number(max)
    ? 'The smallest is larger than the largest'
    : null;
}

/** lists: active option lists by id, so that nothing waits for an option that is not there. */
function conditionProblem(visibleWhen, earlier, lists) {
  for (const { fieldId, operator, value } of visibleWhen?.rules ?? []) {
    if (!fieldId) return 'Choose the field that the condition is about';
    if (!earlier.has(fieldId)) return 'A condition can only use a field that comes earlier';
    if (!['FILLED', 'EMPTY'].includes(operator) && !value)
      return 'Fill in the value of the condition';
    const { type, optionListId } = earlier.get(fieldId);
    const isOrder = ['GREATER', 'LESS'].includes(operator);
    if (isOrder && !['NUMBER', 'DATE'].includes(type))
      return 'Choose the comparison of the condition again';
    const options = isChoice({ type }) && value && lists.get(optionListId)?.options;
    if (options && !options.some(({ id }) => id === value)) {
      return 'Choose the value of the condition again';
    }
  }
  return visibleWhen?.rules.length === 0 ? 'Add a rule to the condition, or turn it off' : null;
}

function* fieldProblems(item, { keys, taken, earlier, lists }) {
  if (!item.label) yield 'Write a label';
  if (!/^[a-z][a-z0-9_]*$/.test(item.key)) {
    yield 'Write a key with small letters, digits and underscores, starting with a letter';
  } else if (keys.has(item.key)) yield `The key “${item.key}” is used twice`;
  const limits = limitProblem(item);
  if (limits) yield limits;
  if (item.format === 'CUSTOM' && !item.mask) yield 'Write the pattern of the format';
  if (isChoice(item)) {
    const list = lists.get(item.optionListId);
    // Without options in it yet, the field is not shown.
    if (!list) yield 'Choose an active option group';
  }
  if (isFile(item)) {
    if (item.fileTypes.length === 0) yield 'Choose at least one file type';
    if (item.fileTypes.some((type) => !FILE_TYPES[item.type].includes(type))) {
      yield 'Choose the file types again';
    }
    if (item.maxSizeMb > env.MAX_UPLOAD_MB) yield `Files can be up to ${env.MAX_UPLOAD_MB} MB`;
  }
  if (item.countryFieldId && earlier.get(item.countryFieldId)?.type !== 'COUNTRY') {
    yield 'The country of a state must come earlier in the form';
  }
  if (item.saveAs && SAVE_AS[item.saveAs] !== item.type) yield 'Choose again where this is saved';
  if (item.saveAs && taken.has(item.saveAs))
    yield 'Another field is already saved in the same place';
  const wrongCondition = conditionProblem(item.visibleWhen, earlier, lists);
  if (wrongCondition) yield wrongCondition;
}

export const optionListIdsIn = (steps) => [
  ...new Set(
    steps.flatMap(({ fields }) => fields.map(({ optionListId }) => optionListId)).filter(Boolean),
  ),
];

/**
 * lists: the active option lists used in the form, by id. The details of the error name the step or
 * field by its id, so that the builder can open it.
 */
export function assertPublishable(steps, lists) {
  const problems = [];
  const report = (id, message) => problems.push({ field: id, message });
  const [keys, taken, earlier, blocks] = [new Set(), new Set(), new Map(), new Set()];
  const enabled = steps.filter(({ isEnabled }) => isEnabled);
  if (steps.length === 0) report('steps', 'Add the first step');
  else if (enabled.length === 0) report('steps', 'Turn on at least one step');

  for (const step of enabled) {
    if (!step.title) report(step.id, 'Write a title');
    if (step.fields.length === 0) report(step.id, 'Add a field, or delete this step');
    const wrongCondition = conditionProblem(step.visibleWhen, earlier, lists);
    if (wrongCondition) report(step.id, wrongCondition);
    for (const item of step.fields) {
      for (const message of fieldProblems(item, { keys, taken, earlier, lists })) {
        report(item.id, message);
      }
      if (isBlock(item)) {
        if (blocks.has(item.type)) report(item.id, 'The form has this already');
        blocks.add(item.type);
        if (item.type === 'REVIEW' && step !== enabled.at(-1)) {
          report(item.id, 'Move this to the last step');
        }
        keys.add(item.key);
        continue;
      }
      keys.add(item.key);
      if (item.saveAs) taken.add(item.saveAs);
      earlier.set(item.id, item);
    }
  }
  const ids = steps.flatMap(({ id, fields }) => [id, ...fields.map((item) => item.id)]);
  if (new Set(ids).size !== ids.length) report('steps', 'Two parts of this form have the same id');
  if (problems.length > 0) {
    throw new AppError(422, 'FORM_INCOMPLETE', 'Complete the form before publishing it', problems);
  }
}

/** Removes settings that only belong to another type of field. */
export const cleanSteps = (steps) =>
  steps.map((step) => ({
    ...step,
    fields: step.fields.map((item) => ({
      ...item,
      ...(!isChoice(item) && { optionListId: null }),
      ...(item.type !== 'STATE' && { countryFieldId: null }),
      ...(!isFile(item) && { fileTypes: [], maxSizeMb: 0 }),
      // Nobody can agree, upload or have an address in advance.
      ...(item.type !== 'ORDER' && { hiddenParts: [], partLabels: {} }),
      ...(isBlock(item) && { isRequired: false, saveAs: '', width: 'FULL', defaultValue: '', visibleWhen: null }),
      ...((item.type === 'CONSENT' || item.type === 'ADDRESS' || isFile(item)) && {
        defaultValue: '',
      }),
      ...(Array.isArray(item.defaultValue) !== isMultiple(item) && {
        defaultValue: isMultiple(item) ? [] : '',
      }),
    })),
  }));

// --- Requests ---

const optionalId = z.preprocess((value) => value || null, z.guid().nullable());
const place = {
  serviceId: optionalId,
  countryId: optionalId,
  originCountryId: optionalId,
  stateId: optionalId,
};
const name = z.string().trim().min(1, 'This is required').max(120);
const description = z.preprocess((value) => value || null, z.string().trim().max(500).nullable());

export const formListSchema = z.object({
  q: z.string().trim().max(100).default(''),
  status: z.enum(['published', 'draft', 'archived']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export const newFormSchema = z.object({ name, description, copyOf: z.guid().optional() });
export const formSettingsSchema = z.object({
  name,
  description,
  assignments: z.array(z.object(place)).max(500),
});
export const saveFormSchema = z.object({
  version: z.number().int().min(1),
  steps: stepsSchema,
  isPublishing: z.boolean().default(false),
});
export const formPreviewSchema = z.object({ steps: stepsSchema, ...place });
export const versionParamsSchema = z.object({ id: z.guid(), versionId: z.guid() });

const answer = z.union([
  z.string().max(6000),
  z.boolean(),
  z.null(),
  z.array(z.string().max(100)).max(200),
  z.partialRecord(
    z.enum(['line1', 'line2', 'city', 'region', 'postalCode', 'countryId', 'stateId']),
    z.string().max(300),
  ),
]);
const formAnswers = {
  formVersionId: z.guid(),
  answers: z.record(z.guid(), answer).default({}),
};
const token = z.string().regex(/^[\w-]{43}$/, 'This link is not complete');
export const submitFormSchema = z.object({
  token,
  ...formAnswers,
  // The price the customer saw, so that nobody agrees to another one.
  total: z.string().max(30).nullable().optional(),
});
const entered = z.record(
  z.string().max(50),
  z.union([z.string().max(5000), z.boolean(), z.null()]),
);
export const draftSchema = z.object({
  token,
  ...formAnswers,
  stepId: z.guid().nullable().default(null),
  // Choices that were entered but not confirmed yet, as the website keeps them.
  order: z
    .object({ service: z.string().max(140), choices: entered, answers: entered })
    .nullable()
    .default(null),
  // The step the customer wants to leave, which is then checked.
  checkStepId: z.guid().optional(),
});
export const staffFormSchema = z.object(formAnswers);
export const staffFileSchema = z.object({ formVersionId: z.guid(), fieldId: z.guid() });
export const customerFileSchema = staffFileSchema.extend({ token });
export const fileParamsSchema = z.object({ id: z.guid(), fileId: z.guid() });
