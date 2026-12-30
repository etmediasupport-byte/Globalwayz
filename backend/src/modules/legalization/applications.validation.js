import { z } from 'zod';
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

/**
 * Sent by anyone from the website. A QUOTE comes from the price calculator. Its price is worked out
 * again here: any amount in the request is ignored.
 */
export const newEnquirySchema = z
  .object({
    kind: z.enum(['QUESTION', 'QUOTE']).default('QUESTION'),
    name: text(120),
    email,
    phone,
    message: z.preprocess((value) => value ?? '', z.string().trim().max(3000)),
    service: optional(z.string().max(120)), // The service's web address.
    ...choices,
    // Hidden from people, so only automated spam fills it in.
    website: z.string().max(500).default(''),
  })
  .refine(({ kind, message }) => kind === 'QUOTE' || message, {
    path: ['message'],
    message: 'This is required',
  })
  .refine(({ kind, service }) => kind !== 'QUOTE' || service, {
    path: ['service'],
    message: 'Choose a service',
  })
  .refine(...needsPages);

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
    answers: z
      .record(z.guid(), z.union([z.string().max(5000), z.boolean(), z.null()]))
      .default({}),
  })
  .refine(...needsPages);

export const eventSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  note: optionalText(1000),
});

const ANSWER_SCHEMAS = {
  TEXT: text(500),
  TEXTAREA: text(5000),
  NUMBER: z.string().trim().regex(/^-?\d{1,15}(\.\d{1,6})?$/, 'Enter a number'),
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
 */
export function checkAnswers(fields, answers) {
  const saved = [];
  const problems = [];

  for (const { id: fieldId, type, label, isRequired, options } of fields) {
    if (type === 'FILE') continue;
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
      const option = options.find((item) => item.id === raw);
      if (option) saved.push({ fieldId, type, label, value: option.id, text: option.label });
      else fail('Choose an item from the list');
    } else {
      const result = ANSWER_SCHEMAS[type].safeParse(raw);
      if (result.success) saved.push({ fieldId, type, label, value: result.data });
      else fail(result.error.issues[0].message);
    }
  }
  return { saved, problems };
}
