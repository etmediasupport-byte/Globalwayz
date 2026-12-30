import { z } from 'zod';
import { id, optionalId, optionalText, positiveMoney, text } from './legalization.validation.js';

const page = z.coerce.number().int().min(1).max(10_000).default(1);
const day = z.iso.date().optional();

/** The filters of a list, which an export uses as well. */
export const exportSchema = z.object({
  q: z.string().trim().max(100).default(''),
  status: z.union([z.guid(), z.literal('archived')]).optional(),
  // The service. Called the same in every list of the dashboard.
  parentId: z.guid().optional(),
  countryId: z.guid().optional(),
  originCountryId: z.guid().optional(),
  stateId: z.guid().optional(),
  assignedTo: z.union([z.guid(), z.enum(['me', 'none'])]).optional(),
  news: z.enum(['yes']).optional(),
  from: day,
  to: day,
});
export const caseListSchema = exportSchema.extend({ page });

export const EVENT_TYPES = [
  ...['CREATED', 'STATUS', 'NOTE', 'MESSAGE', 'EDITED', 'ASSIGNED', 'QUOTE_REVISED'],
  ...['DOCUMENTS_REQUESTED', 'DOCUMENT_RECEIVED', 'DOCUMENT_CHECKED', 'FILE_OPENED'],
  ...['ARCHIVED', 'RESTORED', 'EXPORTED'],
];
export const auditSchema = z.object({
  type: z.enum(EVENT_TYPES).optional(),
  createdById: z.guid().optional(),
  from: day,
  to: day,
  page,
});

export const changeStatusSchema = z.object({ statusId: id, note: optionalText(1000) });
export const messageSchema = z.object({ text: text(3000) });
export const assignSchema = z.object({ userId: optionalId });

const percentage = z.coerce
  .string()
  .trim()
  .regex(/^\d{1,2}(\.\d{1,2})?$/, 'Enter a percentage such as 18');

export const reviseQuoteSchema = z.object({
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Enter a currency code such as INR'),
  lines: z
    .array(
      z.object({ name: text(120), amount: positiveMoney, isTaxable: z.boolean().default(false) }),
    )
    .min(1, 'Add at least one charge')
    .max(50),
  discounts: z.array(z.object({ name: text(120), amount: positiveMoney })).max(10).default([]),
  taxes: z.array(z.object({ name: text(120), rate: percentage })).max(10).default([]),
  reason: text(1000),
});

export const requestDocumentsSchema = z.object({
  items: z
    .array(z.object({ name: text(150), note: optionalText(1000) }))
    .min(1, 'Add at least one document')
    .max(20),
});

export const requestParamsSchema = z.object({ id: z.guid(), requestId: z.guid() });
export const checkRequestSchema = z
  .object({ status: z.enum(['ACCEPTED', 'OPEN', 'CANCELLED']), problem: optionalText(500) })
  .refine(({ status, problem }) => status !== 'OPEN' || problem, {
    path: ['problem'],
    message: 'Say what is wrong with it',
  });
