import { z } from 'zod';
import { id, optional, optionalText } from '../legalization/legalization.validation.js';

/** Item types that show one record of the database. */
export const RECORD_TYPES = Object.freeze({
  SERVICE: 'services',
  CATEGORY: 'categories',
  COUNTRY: 'countries',
  STATE: 'states',
});
/** Item types that list everything there is, so new records appear by themselves. */
export const LIST_TYPES = Object.freeze([
  'SERVICE_TYPES',
  'ALL_CATEGORIES',
  'ALL_COUNTRIES',
  'ALL_STATES',
]);

const SINGLE_TYPES = ['LINK', 'SERVICE', 'COUNTRY', 'STATE'];

const LEVELS = 4;
const MAX_ITEMS = 300;

// A page of this website, or a full address. Never "javascript:" or "//other-website".
const URL_PATTERN = /^(\/(?![/\\])[^\s\\]*|https?:\/\/[^\s/\\][^\s\\]*|mailto:[^\s]+@[^\s]+|tel:\+?[\d\s()-]+)$/i;

const url = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === '' || URL_PATTERN.test(value),
    'Enter a page such as /contact, or a full address that starts with https://',
  );

const itemSchema = (level) =>
  z
    .object({
      id,
      type: z.enum(['LINK', 'GROUP', ...Object.keys(RECORD_TYPES), ...LIST_TYPES]),
      label: z.string().trim().max(60).default(''),
      description: z.string().trim().max(160).default(''),
      icon: optional(z.string().regex(/^[a-z-]{1,40}$/)),
      url: url.default(''),
      isNewTab: z.boolean().default(false),
      isVisible: z.boolean().default(true),
      recordId: optional(id),
      placement: z.enum(['MAIN', 'TOP_BAR']).default('MAIN'),
      isInFooter: z.boolean().default(false),
      showsFeatured: z.boolean().default(false),
      children:
        level === LEVELS
          ? z.array(z.unknown()).max(0, `A menu can have ${LEVELS} levels`).default([])
          : z.array(itemSchema(level + 1)).default([]),
    })
    .superRefine((item, context) => {
      const need = (field, message) => context.addIssue({ code: 'custom', path: [field], message });
      if (RECORD_TYPES[item.type]) {
        if (!item.recordId) need('recordId', 'Choose an item from the list');
      } else if (!item.label) {
        need('label', 'This is required');
      }
      const isSingle = SINGLE_TYPES.includes(item.type) && item.children.length === 0;
      if (item.placement === 'TOP_BAR' && !isSingle) {
        need('placement', 'Only single links fit in the top bar');
      }
      if (item.type === 'LINK' && !item.url) need('url', 'This is required');
    });

const flatten = (items) => items.flatMap((item) => [item, ...flatten(item.children)]);

const itemsSchema = z.array(itemSchema(1)).superRefine((items, context) => {
  const all = flatten(items);
  const fail = (message) => context.addIssue({ code: 'custom', message });
  if (all.length > MAX_ITEMS) fail(`A menu can have up to ${MAX_ITEMS} items`);
  if (new Set(all.map((item) => item.id)).size < all.length) fail('Two items have the same id');
});

export const previewMenuSchema = z.object({ items: itemsSchema });
/** version: the one the changes are based on. 0 when nothing was saved yet. */
export const saveMenuSchema = z.object({ items: itemsSchema, version: z.number().int().min(0) });

const kind = z.enum(Object.values(RECORD_TYPES));
export const kindParamsSchema = z.object({ kind });
export const recordParamsSchema = z.object({ kind, id });
export const recordSchema = z.object({ showInNav: z.boolean(), navLabel: optionalText(60) });
export const orderSchema = z.object({ ids: z.array(id).min(1).max(1000) });
