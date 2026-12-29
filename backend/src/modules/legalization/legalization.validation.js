import { z } from 'zod';

// Numbered steps have their own resource and schema.
export const SECTION_TYPES = ['INTRO', 'TEXT', 'LIST'];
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

// The name of a file made by the image upload endpoint.
const image = optional(z.string().regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/, 'Upload the image again'));
const idList = z.array(id).max(500).default([]);

export const SERVICE_TYPES = ['APOSTILLE', 'ATTESTATION', 'LEGALIZATION'];

// Left empty, a unique address is made from the name.
const slug = optional(
  z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use small letters, numbers and hyphens only'),
);

/** What countries, states and cities have in common. */
const placeDetails = {
  name: text(120),
  slug,
  description: optionalText(10_000),
  image,
  seoTitle: optionalText(120),
  seoDescription: optionalText(320),
  sortOrder,
  isActive,
};

export const countrySchema = z.object({
  ...placeDetails,
  isoCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Enter the two-letter country code'),
  flag: image,
  requirements: optionalText(10_000),
  legalizationType: optional(z.enum(SERVICE_TYPES)),
});

export const stateSchema = z.object({ ...placeDetails, countryId: id });

export const citySchema = z.object({ ...placeDetails, stateId: id });

/** Limits content or a price to a place. Empty parts mean "any". */
const place = { countryId: optionalId, originCountryId: optionalId, stateId: optionalId };

const forPlaceNeedsService = (schema) =>
  schema.refine(
    ({ serviceId, countryId, originCountryId, stateId }) =>
      serviceId || !(countryId || originCountryId || stateId),
    { path: ['serviceId'], message: 'Choose a service to limit this to a place' },
  );

export const visaCategorySchema = z.object({
  name: text(120),
  description: optionalText(500),
  sortOrder,
  isActive,
});

export const categorySchema = visaCategorySchema.extend({ parentId: optionalId });

export const serviceSchema = z.object({
  name: text(120),
  categoryId: id,
  parentId: optionalId,
  type: z.enum(SERVICE_TYPES, 'Choose a type'),
  slug,
  summary: text(300),
  description: optionalText(10_000),
  icon: optional(z.string().regex(/^[a-z-]{1,40}$/)),
  thumbnail: image,
  heroImage: image,
  countryIds: idList,
  originCountryIds: idList,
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
  ...place,
  serviceFee: money,
  governmentFee: moneyOrZero,
  isActive,
});

export const processingTimeSchema = z
  .object({
    serviceId: id,
    ...place,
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
  originCountryId: optionalId,
  stateId: optionalId,
  cityId: optionalId,
  visaCategoryId: optionalId,
  isPublished: z.boolean().default(false),
  isActive,
});

const chosenIds = (message) => z.array(id).min(1, message).max(500);

export const bulkMappingSchema = z.object({
  serviceIds: chosenIds('Choose at least one service'),
  countryIds: chosenIds('Choose at least one destination'),
  originCountryIds: idList,
  stateIds: idList,
  cityIds: idList,
  visaCategoryIds: idList,
  isPublished: z.boolean().default(false),
});

export const translationOptionSchema = z.object({
  sourceLanguage: text(60),
  targetLanguage: text(60),
  pricePerPage: money,
  sortOrder,
  isActive,
});

const heading = text(200);
const items = z
  .array(z.object({ title: text(200), text: z.string().trim().max(2000).default('') }))
  .max(50)
  .default([]);
const body = optionalText(10_000);

export const sectionSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    type: z.enum(SECTION_TYPES),
    heading,
    body,
    items,
    sortOrder,
    isActive,
  }),
);

export const stepsSchema = forPlaceNeedsService(
  z.object({ serviceId: optionalId, ...place, heading, body, items, sortOrder, isActive }),
).transform((steps) => ({ ...steps, type: 'STEPS' }));

/** Empty parts keep what the service, or a wider place, already has. */
export const heroSchema = z.object({
  serviceId: id,
  ...place,
  title: optionalText(200),
  summary: optionalText(300),
  description: optionalText(10_000),
  image,
  isActive,
});

export const documentSchema = z.object({
  serviceId: id,
  ...place,
  name: text(200),
  description: optionalText(1000),
  isRequired: z.boolean().default(true),
  sortOrder,
  isActive,
});

export const faqSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    question: text(300),
    answer: text(10_000),
    sortOrder,
    isActive,
  }),
);

export const reviewSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    customerName: text(120),
    rating: z.coerce.number('Choose a rating').int().min(1, 'Choose a rating').max(5),
    text: text(3000),
    sortOrder,
    isActive,
  }),
);

export const seoSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    title: text(120),
    description: text(320),
    isIndexed: z.boolean().default(true),
    isActive,
  }),
);

export const notificationSchema = z.object({
  recipient: optional(email),
  subject: text(200),
  body: text(10_000),
  isActive,
});

export const optionListSchema = z.object({ name: text(120), isActive });

export const optionSchema = z.object({ optionListId: id, label: text(150), sortOrder, isActive });

export const fieldSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    type: z.enum(FIELD_TYPES),
    optionListId: optionalId,
    label: text(150),
    helpText: optionalText(300),
    isRequired: z.boolean().default(false),
    sortOrder,
    isActive,
  }),
)
  .refine(({ type, optionListId }) => type !== 'SELECT' || optionListId, {
    path: ['optionListId'],
    message: 'Choose the dropdown list to show',
  })
  .transform((field) => (field.type === 'SELECT' ? field : { ...field, optionListId: null }));

// "none" finds items that are not limited to a place of that kind.
const placeFilter = z.union([z.guid(), z.literal('none')]).optional();

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).default(''),
  parentId: z.guid().optional(),
  // Archived items are listed only when asked for.
  status: z.enum(['active', 'inactive', 'archived', 'published', 'draft']).optional(),
  type: z.enum(SERVICE_TYPES).optional(),
  countryId: placeFilter,
  originCountryId: placeFilter,
  stateId: placeFilter,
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

const placeParts = z.object({ serviceId: id, ...place });
export const levelsQuerySchema = placeParts;
/** Copies one kind of content from one level of a service to another. */
export const copyContentSchema = z.object({ from: placeParts, to: placeParts });

const slugText = z.string().max(140);
export const slugParamsSchema = z.object({ slug: slugText });
/** The web addresses of a destination and an issuing place, for the page of a combination. */
export const pageQuerySchema = z.object({
  destination: slugText.optional(),
  originCountry: slugText.optional(),
  state: slugText.optional(),
  city: slugText.optional(),
});
export const placeParamsSchema = z.object({
  kind: z.enum(['countries', 'states', 'cities']),
  slug: slugText,
});
export const translationPages = z.preprocess(
  (value) => (value === '' || value === null ? 0 : value),
  z.coerce.number().int().min(0).max(1000).default(0),
);

/** Everything that affects the price of a service. */
export const choices = {
  countryId: optionalId,
  originCountryId: optionalId,
  stateId: optionalId,
  cityId: optionalId,
  visaCategoryId: optionalId,
  processingTimeId: optionalId,
  translationOptionId: optionalId,
  translationPages,
};
export const quoteQuerySchema = z.object(choices);
export const adminQuoteQuerySchema = z.object({ serviceId: id, ...choices });
