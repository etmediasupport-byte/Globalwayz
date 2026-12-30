import { z } from 'zod';
import { fromHundredths, toHundredths } from '../../utils/money.js';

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
export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(191)
  .pipe(z.email('Enter a valid email address'));
const money = z.coerce
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Enter an amount such as 1500 or 1500.50');
const moneyOrZero = z.preprocess((value) => (value === '' ? '0' : value), money.default('0'));
/** An empty input is a mistake here, not a zero. */
const wholeNumber = (message, min, max) =>
  z
    .preprocess((value) => (value === '' ? undefined : value), z.coerce.number(message))
    .pipe(z.number(message).int(message).min(min, message).max(max, message));
const days = wholeNumber('Enter a number of days', 0, 1000);
const sortOrder = z.coerce.number().int().min(0).max(100_000).default(0);
const isActive = z.boolean().default(true);

// The name of a file made by the image upload endpoint.
const image = optional(
  z.string().regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/, 'Upload the image again'),
);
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

const icon = optional(z.string().regex(/^[a-z-]{1,40}$/));
/** How a record appears in the website menus. */
const inMenus = { showInNav: z.boolean().default(true), navLabel: optionalText(60) };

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
  ...inMenus,
  isoCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Enter the two-letter country code'),
  flag: image,
  requirements: optionalText(10_000),
  legalizationType: optional(z.enum(SERVICE_TYPES)),
});

export const stateSchema = z.object({ ...placeDetails, ...inMenus, countryId: id });

export const citySchema = z.object({ ...placeDetails, stateId: id });

/** Limits content or a price to a place. Empty parts mean "any". */
const place = { countryId: optionalId, originCountryId: optionalId, stateId: optionalId };

const forPlaceNeedsService = (schema) =>
  schema.refine(
    ({ serviceId, countryId, originCountryId, stateId }) =>
      serviceId || !(countryId || originCountryId || stateId),
    { path: ['serviceId'], message: 'Choose a service to limit this to a place' },
  );

export const categorySchema = z.object({
  name: text(120),
  parentId: optionalId,
  description: optionalText(500),
  icon,
  ...inMenus,
  sortOrder,
  isActive,
});

export const serviceSchema = z.object({
  name: text(120),
  categoryId: id,
  parentId: optionalId,
  type: z.enum(SERVICE_TYPES, 'Choose a type'),
  slug,
  summary: text(300),
  description: optionalText(10_000),
  icon,
  thumbnail: image,
  heroImage: image,
  countryIds: idList,
  originCountryIds: idList,
  stateIds: idList,
  cityIds: idList,
  sortOrder,
  ...inMenus,
  isFeatured: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  isActive,
});

// Only currencies with two decimals, because amounts are kept in hundredths.
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'CAD', 'AUD', 'SGD'];
const currency = z.enum(CURRENCIES, 'Choose a currency').default('INR');

export const MAX_DOCUMENTS = 1000;
const NUMBER_OF_DOCUMENTS = `Enter a number from 1 to ${MAX_DOCUMENTS}`;
const quantity = wholeNumber(NUMBER_OF_DOCUMENTS, 1, MAX_DOCUMENTS);

/** Written the same way whatever was typed: "5" becomes "5.00". */
const storedMoney = money.transform((value) => fromHundredths(toHundredths(value)));
const percentage = z.coerce
  .string()
  .trim()
  .regex(/^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/, 'Enter a percentage from 0 to 100');
const shortName = z.preprocess((value) => value ?? '', z.string().trim().max(80));
const few = (schema) => z.array(schema).max(30).default([]);

const charge = z
  .object({
    type: z.enum(
      [
        'SERVICE',
        'GOVERNMENT',
        'VERIFICATION',
        'TRANSLATION',
        'COURIER',
        'PROCESSING',
        'ADDITIONAL',
      ],
      'Choose a type',
    ),
    // Shown to the customer instead of the name of the type.
    name: shortName,
    amount: storedMoney,
    per: z.enum(['DOCUMENT', 'APPLICATION', 'PAGE'], 'Choose what this is charged for'),
    isTaxable: z.boolean().default(false),
  })
  .refine(({ type, per }) => per !== 'PAGE' || type === 'TRANSLATION', {
    path: ['per'],
    message: 'Only a translation fee can be charged per page',
  });

const discount = z
  .object({
    name: text(80),
    kind: z.enum(['PERCENT', 'AMOUNT'], 'Choose a kind'),
    value: storedMoney,
    appliesTo: z.enum(['SERVICE', 'ALL'], 'Choose what this is taken off'),
    quantityMin: z.preprocess((value) => (value === '' ? 1 : value), quantity.default(1)),
  })
  .refine(({ kind, value }) => kind !== 'PERCENT' || Number(value) <= 100, {
    path: ['value'],
    message: 'Enter a percentage from 0 to 100',
  });

const tax = z.object({ name: text(80), rate: percentage });

export const priceSchema = z
  .object({
    name: optionalText(120),
    serviceId: id,
    ...place,
    processingOptionId: optionalId,
    mode: z.enum(['FIXED', 'CUSTOM_QUOTE'], 'Choose a kind of price').default('FIXED'),
    currency,
    quantityMin: z.preprocess((value) => (value === '' ? 1 : value), quantity.default(1)),
    quantityMax: optional(quantity),
    startsOn: optional(z.iso.date('Enter a date')),
    endsOn: optional(z.iso.date('Enter a date')),
    charges: few(charge),
    discounts: few(discount),
    taxes: few(tax),
    isPublished: z.boolean().default(false),
    isActive,
  })
  .refine(({ quantityMin, quantityMax }) => quantityMax === null || quantityMin <= quantityMax, {
    path: ['quantityMax'],
    message: 'This cannot be less than the smallest number',
  })
  .refine(({ startsOn, endsOn }) => !startsOn || !endsOn || startsOn <= endsOn, {
    path: ['endsOn'],
    message: 'This cannot be before the first day',
  })
  .refine(
    ({ mode, charges }) =>
      mode === 'CUSTOM_QUOTE' ||
      charges.some(({ type, amount }) => type !== 'TRANSLATION' && Number(amount) > 0),
    { path: ['charges'], message: 'Add at least one charge above zero, or choose a custom quote' },
  );

const inOrder = [
  ({ daysMin, daysMax }) => daysMin === null || daysMax === null || daysMin <= daysMax,
  { path: ['daysMax'], message: 'This cannot be less than the fastest time' },
];

// Left empty, a new item comes last and an existing one stays where it is.
const position = optional(z.coerce.number().int().min(0).max(100_000));

/** What every option has. Left empty, the value is made from the name. */
const optionParts = {
  value: optional(
    z
      .string()
      .trim()
      .max(60)
      .regex(/^[A-Za-z0-9_-]+$/, 'Use only letters, numbers, hyphens and underscores'),
  ),
  description: optionalText(500),
  serviceIds: idList,
  countryIds: idList,
  stateIds: idList,
  sortOrder: position,
  isActive,
};
const optionFee = {
  extraFee: moneyOrZero,
  extraFeePer: z.enum(['DOCUMENT', 'APPLICATION']).default('APPLICATION'),
  currency,
};

export const visaCategorySchema = z.object({ name: text(120), ...optionParts, ...optionFee });

export const processingOptionSchema = z
  .object({
    name: text(80),
    ...optionParts,
    ...optionFee,
    daysMin: days,
    daysMax: days,
    isForAllServices: z.boolean().default(true),
  })
  .refine(...inOrder);

export const processingTimeSchema = z
  .object({
    processingOptionId: id,
    serviceId: id,
    ...place,
    isAvailable: z.boolean().default(true),
    daysMin: optional(days),
    daysMax: optional(days),
    extraFee: optional(money),
    isActive,
  })
  .refine(({ daysMin, daysMax }) => (daysMin === null) === (daysMax === null), {
    path: ['daysMax'],
    message: 'Enter both times, or leave both empty',
  })
  .refine(...inOrder);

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

export const translationOptionSchema = z
  .object({
    sourceLanguageId: id,
    targetLanguageId: id,
    ...optionParts,
    pricePerPage: money,
    currency,
  })
  .refine(({ sourceLanguageId, targetLanguageId }) => sourceLanguageId !== targetLanguageId, {
    path: ['targetLanguageId'],
    message: 'Choose another language',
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

export const optionListSchema = z.object({
  name: text(120),
  description: optionalText(300),
  sortOrder: position,
  isActive,
});

export const optionSchema = z.object({
  optionListId: id,
  label: text(150),
  ...optionParts,
  ...optionFee,
  dependsOnIds: idList,
});

export const fieldSchema = forPlaceNeedsService(
  z.object({
    serviceId: optionalId,
    ...place,
    type: z.enum(FIELD_TYPES),
    optionListId: optionalId,
    label: text(150),
    helpText: optionalText(300),
    isRequired: z.boolean().default(false),
    isInCalculator: z.boolean().default(false),
    sortOrder,
    isActive,
  }),
)
  .refine(({ type, optionListId }) => type !== 'SELECT' || optionListId, {
    path: ['optionListId'],
    message: 'Choose the dropdown list to show',
  })
  .transform((field) => ({
    ...field,
    optionListId: field.type === 'SELECT' ? field.optionListId : null,
    isInCalculator: field.isInCalculator && field.type !== 'FILE',
  }));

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
/** All items of a list, in their new order. */
export const reorderSchema = z.object({ ids: z.array(z.guid()).min(1).max(1000) });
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
  processingOptionId: optionalId,
  translationOptionId: optionalId,
  translationPages,
  documentCount: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    quantity.default(1),
  ),
};
// Options of lists that were chosen, separated by commas, because they can cost extra.
const optionIds = z.preprocess(
  (value) => (typeof value === 'string' && value ? value.split(',') : []),
  z.array(z.guid()).max(50),
);
export const quoteQuerySchema = z.object({ ...choices, optionIds });
export const adminQuoteQuerySchema = z.object({ serviceId: id, ...choices, optionIds });
export const simulationQuerySchema = adminQuoteQuerySchema.extend({
  // The day to price for. Without one it is today.
  day: z.preprocess((value) => value || undefined, z.iso.date('Enter a date').optional()),
});
