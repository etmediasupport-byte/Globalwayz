import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { z } from 'zod';
import { hasFee, optionsByField } from './legalization.options.js';
import {
  choices,
  email,
  id,
  optional,
  optionalId,
  optionalText,
  text,
} from './legalization.validation.js';

const phone = optional(
  z
    .string()
    .trim()
    .max(30)
    .regex(/^\+?[\d\s()-]{6,}$/, 'Enter a valid phone number'),
);
const answers = z
  .record(z.guid(), z.union([z.string().max(5000), z.boolean(), z.null()]))
  .default({});
// Hidden from people, so only automated spam fills it in.
const website = z.string().max(500).default('');
const page = z.coerce.number().int().min(1).max(10_000).default(1);

export const ENQUIRY_STATUSES = ['NEW', 'CONTACTED', 'CONVERTED', 'CLOSED'];
export const APPLICATION_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED'];

const listQuery = (statuses) =>
  z.object({
    q: z.string().trim().max(100).default(''),
    status: z.enum([...statuses, 'archived']).optional(),
    parentId: z.guid().optional(),
    page,
  });
export const enquiryListSchema = listQuery(ENQUIRY_STATUSES);
export const applicationListSchema = listQuery(APPLICATION_STATUSES);

export const idParamsSchema = z.object({ id: z.guid() });

const needsPages = [
  ({ translationOptionId, translationPages }) => !translationOptionId || translationPages,
  { path: ['translationPages'], message: 'Enter the number of pages' },
];

/** A question sent by anyone from the website. */
export const newEnquirySchema = z
  .object({
    name: text(120),
    email,
    phone,
    message: text(3000),
    service: optional(z.string().max(120)), // The service's web address.
    ...choices,
    website,
  })
  .refine(...needsPages);

/** Complete with its country code, and saved the same way however it was typed: +919876543210. */
const internationalPhone = text(40).transform((value, context) => {
  const number = parsePhoneNumberFromString(value);
  if (number?.isValid()) return number.number;
  context.addIssue({
    code: 'custom',
    message: 'Enter a valid phone number for the chosen country code',
  });
  return z.NEVER;
});
const token = z.string().regex(/^[\w-]{43}$/, 'This link is not complete');

/**
 * Sent by the quote calculator. The price is worked out by the server: any amount in the request is
 * ignored.
 */
export const newQuoteSchema = z
  .object({
    name: text(120),
    email,
    phone: internationalPhone,
    service: z.string('Choose a service').min(1, 'Choose a service').max(140),
    ...choices,
    answers,
    // From an earlier calculation of the same customer, which is then replaced.
    token: optional(token),
    website,
  })
  .refine(...needsPages);

/** The same choices, changed in the application form. */
export const quoteChoicesSchema = z
  .object({
    token,
    service: z.string('Choose a service').min(1, 'Choose a service').max(140),
    ...choices,
    answers,
  })
  .refine(...needsPages);

export const openQuoteSchema = z.object({ token });

/** Everything that affects the price comes from the saved quote. */
export const quoteApplicationSchema = z.object({
  token,
  customerName: text(120),
  email,
  phone: internationalPhone,
  deliveryCountryId: optionalId,
  deliveryStateId: optionalId,
  deliveryAddress: optionalText(500),
  answers,
});

// CONVERTED is set only by creating an application from the enquiry.
export const enquiryStatusSchema = z.object({ status: z.enum(['NEW', 'CONTACTED', 'CLOSED']) });

export const applicationSchema = z
  .object({
    enquiryId: optionalId,
    customerName: text(120),
    email,
    phone,
    serviceId: id,
    ...choices,
    deliveryCountryId: optionalId,
    deliveryStateId: optionalId,
    deliveryAddress: optionalText(500),
    answers,
  })
  .refine(...needsPages);

export const eventSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: optionalText(1000),
});

const ANSWER_SCHEMAS = {
  TEXT: text(500),
  TEXTAREA: text(5000),
  NUMBER: z
    .string()
    .trim()
    .regex(/^-?\d{1,15}(\.\d{1,6})?$/, 'Enter a number'),
  EMAIL: email,
  PHONE: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{6,30}$/, 'Enter a valid phone number'),
  DATE: z.iso.date('Enter a date'),
};

/**
 * Checks answers against the fields built in the admin dashboard.
 * Files are not collected yet, so FILE fields are skipped.
 * previous: answers saved before. A chosen option that did not change keeps its saved text, and stays
 * allowed when it has been renamed or removed since.
 */
export function checkAnswers(fields, answers, previous = []) {
  const unchanged = new Map(
    previous
      .filter(({ fieldId, type, value }) => type === 'SELECT' && answers[fieldId] === value)
      .map((answer) => [answer.fieldId, answer]),
  );
  const offered = optionsByField(
    fields,
    answers,
    [...unchanged.values()].map(({ value }) => value),
  );
  const saved = [];
  const problems = [];

  for (const { id: fieldId, type, label, isRequired } of fields) {
    if (type === 'FILE') continue;
    if (unchanged.has(fieldId)) {
      saved.push(unchanged.get(fieldId));
      continue;
    }
    // Nothing to choose after the other answers.
    if (type === 'SELECT' && offered.get(fieldId).length === 0) continue;
    const raw = answers[fieldId];
    const isEmpty = raw === undefined || raw === null || raw === '' || raw === false;
    const fail = (message) => problems.push({ field: `body.answers.${fieldId}`, message });

    if (isEmpty) {
      if (isRequired) fail('This is required');
      continue;
    }
    if (type === 'CHECKBOX') {
      saved.push({ fieldId, type, label, value: true });
    } else if (type === 'SELECT') {
      const option = offered.get(fieldId).find((item) => item.id === raw);
      if (!option) {
        fail('Choose an item from the list');
        continue;
      }
      saved.push({
        fieldId,
        type,
        label,
        value: option.id,
        // Copied, so that later changes to the option do not alter the answer.
        text: option.label,
        code: option.value,
        ...(hasFee(option) && { isPriced: true }),
      });
    } else {
      const result = ANSWER_SCHEMAS[type].safeParse(raw);
      if (result.success) saved.push({ fieldId, type, label, value: result.data });
      else fail(result.error.issues[0].message);
    }
  }
  return { saved, problems };
}
