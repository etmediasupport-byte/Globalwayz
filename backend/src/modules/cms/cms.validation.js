import { z } from 'zod';
import { id, optionalId } from '../legalization/legalization.validation.js';
import { PAGE_KINDS } from './cms.target.js';

const REQUIRED = { SERVICE: 'serviceId', COUNTRY: 'countryId', STATE: 'stateId', CITY: 'cityId' };

export const targetSchema = z
  .object({
    kind: z.enum(PAGE_KINDS),
    serviceId: optionalId,
    countryId: optionalId,
    originCountryId: optionalId,
    stateId: optionalId,
    cityId: optionalId,
  })
  .refine((target) => !REQUIRED[target.kind] || target[REQUIRED[target.kind]], 'Choose what this page is about');

export const saveSchema = z.object({
  target: targetSchema,
  version: z.number().int().min(0),
  // cms.sections.js checks what is inside.
  document: z.looseObject({ type: z.literal('page'), sections: z.array(z.looseObject({})) }),
  event: z.enum(['SAVED', 'IMPORTED', 'COPIED', 'RESTORED', 'PUBLISHED']).optional(),
  isDraftKept: z.boolean().default(false),
});

/** revisionId: an earlier version instead of the draft. */
export const previewSchema = z.intersection(targetSchema, z.object({ revisionId: optionalId }));

export const unpublishSchema = z.object({ target: targetSchema });

const emptyToNone = (schema) => z.preprocess((value) => value || undefined, schema.optional());

export const listPagesSchema = z.object({
  q: emptyToNone(z.string().trim().max(100)),
  kind: emptyToNone(z.enum(PAGE_KINDS)),
  status: emptyToNone(z.enum(['published', 'draft'])),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const pageParamsSchema = z.object({ id });
export const revisionParamsSchema = z.object({ id, revisionId: id });
