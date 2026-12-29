import * as schemas from './legalization.validation.js';

const byOrderAnd = (field) => [{ sortOrder: 'asc' }, { [field]: 'asc' }];
const nameOf = { select: { name: true } };
const idOnly = { select: { id: true } };
const scopeKey = (...ids) => ids.map((id) => id ?? '-').join(':');

/** Identifies the main legalization page in the SEO table. */
export const MAIN_PAGE_KEY = 'main';

/**
 * Everything the admin can manage. Each entry gets list, create, update, status, archive and
 * delete endpoints. To manage something new, add its model, its schema and one entry here.
 *
 * searchField: column matched by ?q=      parentField: column matched by ?parentId=
 * isFixed:     true when rows can be edited but not added or removed
 * parentWhere: used instead of parentField when the filter is not a plain match
 * isTree:      items can be nested through parentId
 * hasSlug:     an empty slug is filled in from the name
 * hasPublish:  has isPublished as well as isActive
 * check:       extra rule for saved data, returning { field, message } when it is broken
 */
export const RESOURCES = Object.freeze({
  services: {
    model: 'legalizationService',
    schema: schemas.serviceSchema,
    searchField: 'name',
    // A category also lists the services of its subcategories.
    parentWhere: (id) => ({
      category: { OR: [{ id }, { parentId: id }, { parent: { parentId: id } }] },
    }),
    orderBy: byOrderAnd('name'),
    include: {
      category: nameOf,
      parent: nameOf,
      countries: idOnly,
      states: idOnly,
      cities: idOnly,
    },
    isTree: true,
    hasPublish: true,
    hasSlug: true,
    toData: ({ countryIds, stateIds, cityIds, ...data }, { isNew }) => {
      const link = (ids) => ({ [isNew ? 'connect' : 'set']: ids.map((id) => ({ id })) });
      return {
        ...data,
        countries: link(countryIds),
        states: link(stateIds),
        cities: link(cityIds),
      };
    },
  },
  categories: {
    model: 'legalizationCategory',
    schema: schemas.categorySchema,
    searchField: 'name',
    parentField: 'parentId',
    orderBy: byOrderAnd('name'),
    include: { parent: nameOf, _count: { select: { services: true, children: true } } },
    isTree: true,
  },
  prices: {
    model: 'legalizationPrice',
    schema: schemas.priceSchema,
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, { createdAt: 'asc' }],
    include: { service: nameOf, country: nameOf, state: nameOf },
    toData: (data) => ({ ...data, scopeKey: scopeKey(data.countryId, data.stateId) }),
  },
  'processing-times': {
    model: 'legalizationProcessingTime',
    schema: schemas.processingTimeSchema,
    searchField: 'name',
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, ...byOrderAnd('name')],
    include: { service: nameOf, country: nameOf },
    toData: (data) => ({ ...data, scopeKey: scopeKey(data.countryId) }),
  },
  mappings: {
    model: 'legalizationServiceMapping',
    schema: schemas.mappingSchema,
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, { country: { name: 'asc' } }],
    include: { service: nameOf, country: nameOf, state: nameOf, visaCategory: nameOf },
    toData: (data) => ({ ...data, scopeKey: scopeKey(data.stateId, data.visaCategoryId) }),
  },
  'visa-categories': {
    model: 'legalizationVisaCategory',
    schema: schemas.visaCategorySchema,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
  },
  translations: {
    model: 'legalizationTranslationOption',
    schema: schemas.translationOptionSchema,
    searchField: 'sourceLanguage',
    orderBy: [...byOrderAnd('sourceLanguage'), { targetLanguage: 'asc' }],
  },
  faqs: {
    model: 'legalizationFaq',
    schema: schemas.faqSchema,
    searchField: 'question',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('question')],
    include: { service: nameOf },
  },
  reviews: {
    model: 'legalizationReview',
    schema: schemas.reviewSchema,
    searchField: 'customerName',
    parentField: 'serviceId',
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    include: { service: nameOf },
  },
  seo: {
    model: 'legalizationSeo',
    schema: schemas.seoSchema,
    searchField: 'title',
    parentField: 'serviceId',
    orderBy: [{ title: 'asc' }],
    include: { service: nameOf },
    toData: (data) => ({ ...data, pageKey: data.serviceId ?? MAIN_PAGE_KEY }),
  },
  notifications: {
    model: 'legalizationNotification',
    schema: schemas.notificationSchema,
    searchField: 'subject',
    orderBy: [{ event: 'asc' }],
    isFixed: true,
    check: ({ event, isActive, recipient }) =>
      event === 'ENQUIRY_TEAM' && isActive && !recipient
        ? { field: 'body.recipient', message: 'Enter the email address of your team' }
        : null,
  },
  sections: {
    model: 'legalizationPageSection',
    schema: schemas.sectionSchema,
    searchField: 'heading',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('heading')],
    include: { service: nameOf },
  },
  fields: {
    model: 'legalizationField',
    schema: schemas.fieldSchema,
    searchField: 'label',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('label')],
    include: { service: nameOf, optionList: nameOf },
  },
  'option-lists': {
    model: 'legalizationOptionList',
    schema: schemas.optionListSchema,
    searchField: 'name',
    orderBy: [{ name: 'asc' }],
    include: { _count: { select: { options: true } } },
  },
  options: {
    model: 'legalizationOption',
    schema: schemas.optionSchema,
    searchField: 'label',
    parentField: 'optionListId',
    orderBy: [{ optionList: { name: 'asc' } }, ...byOrderAnd('label')],
    include: { optionList: nameOf },
  },
  countries: {
    model: 'country',
    schema: schemas.countrySchema,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
  },
  states: {
    model: 'state',
    schema: schemas.stateSchema,
    searchField: 'name',
    parentField: 'countryId',
    orderBy: [{ country: { name: 'asc' } }, ...byOrderAnd('name')],
    include: { country: nameOf },
  },
  cities: {
    model: 'city',
    schema: schemas.citySchema,
    searchField: 'name',
    parentField: 'stateId',
    orderBy: [{ state: { name: 'asc' } }, ...byOrderAnd('name')],
    include: { state: nameOf },
  },
});
