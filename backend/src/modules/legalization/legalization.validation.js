import { z } from 'zod';

export const SECTION_TYPES = ['INTRO', 'TEXT', 'LIST', 'STEPS'];
export const FIELD_TYPES = [
  'TEXT',
  'TEXTAREA',
  'NUMBER',
  'EMAIL',
  'PHONE',
  'DATE',
  'CHECKBOX',
  'SELECT',
  'FILE',
];

// Forms send empty inputs as '', and records are always saved whole, so both mean "no value".
export const optional = (schema) =>
  z.preprocess((value) => (value === '' || value === undefined ? null : value), schema.nullable());

export const text = (max) => z.string().trim().min(1, 'This is required').max(max);
export const optionalText = (max) => optional(z.string().trim().max(max));
export const id = z.guid('Choose an item from the list');
export const optionalId = optional(id);
export const email = z.string().trim().toLowerCase().max(191).pipe(z.email('Enter a valid email address'));
const money = z.coerce
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Enter an amount such as 1500 or 1500.50');
const moneyOrZero = z.preprocess((value) => (value === '' ? '0' : value), money.default('0'));
const days = z
  .preprocess((value) => (value === '' ? undefined : value), z.coerce.number('Enter a number of days'))
  .pipe(z.number().int().min(0).max(1000));
const sortOrder = z.coerce.number().int().min(0).max(100_000).default(0);
const isActive = z.boolean().default(true);

export const countrySchema = z.object({
  name: text(120),
  isoCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Enter the two-letter country code'),
  sortOrder,
  isActive,
});

export const stateSchema = z.object({ countryId: id, name: text(120), sortOrder, isActive });

export const citySchema = z.object({ stateId: id, name: text(120), sortOrder, isActive });

export const SERVICE_TYPES = ['APOSTILLE', 'ATTESTATION', 'LEGALIZATION'];

export const visaCategorySchema = z.object({
  name: text(120),
  description: optionalText(500),
  sortOrder,
  isActive,
});

export const categorySchema = visaCategorySchema.extend({ parentId: optionalId });

// The name of a file made by the image upload endpoint.
const image = optional(z.string().regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/, 'Upload the image again'));
const idList = z.array(id).max(500).default([]);

export const serviceSchema = z.object({
  name: text(120),
  categoryId: id,
  parentId: optionalId,
  type: z.enum(SERVICE_TYPES, 'Choose a type'),
  // Left empty, a unique address is made from the name.
  slug: optional(
    z
      .string()
      .trim()
      .max(120)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and hyphens only'),
  ),
  summary: text(300),
  description: optionalText(10_000),
  icon: optional(z.string().regex(/^[a-z-]{1,40}$/)),
  thumbnail: image,
  heroImage: image,
  countryIds: idList,
  stateIds: idList,
  cityIds: idList,
  sortOrder,
  showInNav: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  isActive,
});

export const priceSchema = z.object({
  serviceId: id,
  countryId: optionalId,
  stateId: optionalId,
  serviceFee: money,
  governmentFee: moneyOrZero,
  isActive,
});

export const processingTimeSchema = z
  .object({
    serviceId: id,
    countryId: optionalId,
    name: text(80),
    daysMin: days,
    daysMax: days,
    extraFee: moneyOrZero,
    sortOrder,
    isActive,
  })
  .refine(({ daysMin, daysMax }) => daysMin <= daysMax, {
    path: ['daysMax'],
    message: 'This cannot be less than the fastest time',
  });

export const mappingSchema = z.object({
  serviceId: id,
  countryId: id,
  stateId: optionalId,
  visaCategoryId: optionalId,
  isActive,
});

export const translationOptionSchema = z.object({
  sourceLanguage: text(60),
  targetLanguage: text(60),
  pricePerPage: money,
  sortOrder,
  isActive,
});

export const sectionSchema = z.object({
  serviceId: optionalId,
  type: z.enum(SECTION_TYPES),
  heading: text(200),
  body: optionalText(10_000),
  items: z
    .array(z.object({ title: text(200), text: z.string().trim().max(2000).default('') }))
    .max(50)
    .default([]),
  sortOrder,
  isActive,
});

export const faqSchema = z.object({
  serviceId: optionalId,
  question: text(300),
  answer: text(10_000),
  sortOrder,
  isActive,
});

export const reviewSchema = z.object({
  serviceId: optionalId,
  customerName: text(120),
  rating: z.coerce.number('Choose a rating').int().min(1, 'Choose a rating').max(5),
  text: text(3000),
  sortOrder,
  isActive,
});

export const seoSchema = z.object({
  serviceId: optionalId,
  title: text(120),
  description: text(320),
  isIndexed: z.boolean().default(true),
  isActive,
});

export const notificationSchema = z.object({
  recipient: optional(email),
  subject: text(200),
  body: text(10_000),
  isActive,
});

export const optionListSchema = z.object({ name: text(120), isActive });

export const optionSchema = z.object({ optionListId: id, label: text(150), sortOrder, isActive });

export const fieldSchema = z
  .object({
    serviceId: optionalId,
    type: z.enum(FIELD_TYPES),
    optionListId: optionalId,
    label: text(150),
    helpText: optionalText(300),
    isRequired: z.boolean().default(false),
    sortOrder,
    isActive,
  })
  .refine(({ type, optionListId }) => type !== 'SELECT' || optionListId, {
    path: ['optionListId'],
    message: 'Choose the dropdown list to show',
  })
  .transform((field) => (field.type === 'SELECT' ? field : { ...field, optionListId: null }));

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).default(''),
  parentId: z.guid().optional(),
  // Archived items are listed only when asked for.
  status: z.enum(['active', 'inactive', 'archived', 'published', 'draft']).optional(),
  type: z.enum(SERVICE_TYPES).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const itemParamsSchema = z.object({ resource: z.string(), id: z.guid() });
export const statusSchema = z.object({ isActive: z.boolean() });
export const publishSchema = z.object({ isPublished: z.boolean() });
export const bulkSchema = z.object({
  ids: z.array(z.guid()).min(1).max(100),
  action: z.enum(['activate', 'deactivate', 'publish', 'unpublish', 'archive']),
});
export const archiveSchema = z.object({ isArchived: z.boolean() });

export const slugParamsSchema = z.object({ slug: z.string().max(120) });
export const translationPages = z.preprocess(
  (value) => (value === '' || value === null ? 0 : value),
  z.coerce.number().int().min(0).max(1000).default(0),
);

/** Everything that affects the price of a service. */
export const choices = {
  countryId: optionalId,
  stateId: optionalId,
  cityId: optionalId,
  visaCategoryId: optionalId,
  processingTimeId: optionalId,
  translationOptionId: optionalId,
  translationPages,
};
export const quoteQuerySchema = z.object(choices);
export const adminQuoteQuerySchema = z.object({ serviceId: id, ...choices });
