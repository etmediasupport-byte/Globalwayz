import { toDate, toDay } from '../../utils/days.js';
import { isToTeam } from './legalization.notifications.js';
import { checkDependencies } from './legalization.options.js';
import { placeKey, whyHidden } from './legalization.places.js';
import { describeConflict, findConflict } from './legalization.pricing.js';
import { findTranslationName } from './legalization.repository.js';
import * as schemas from './legalization.validation.js';

const byOrderAnd = (field) => [{ sortOrder: 'asc' }, { [field]: 'asc' }];
const nameOf = { select: { name: true } };
const idOnly = { select: { id: true } };
const labelOnly = { select: { label: true } };
const withPlaceKey = (data) => ({ ...data, scopeKey: placeKey(data) });
const placeNames = { country: nameOf, originCountry: nameOf, state: nameOf };
const forPlace = { include: { service: nameOf, ...placeNames }, hasPlace: true, hasContent: true };
const placeState = { select: { name: true, slug: true, isActive: true } };

/** The most specific issuing place is enough, because a state belongs to one country. */
export const mappingKey = ({ originCountryId, stateId, cityId, visaCategoryId }) =>
  `${cityId ?? stateId ?? originCountryId ?? '-'}:${visaCategoryId ?? '-'}`;

/** Identifies the main legalization page in the SEO table. */
export const MAIN_PAGE_KEY = 'main';

const pageKey = (data) => {
  if (!data.serviceId) return MAIN_PAGE_KEY;
  const place = placeKey(data);
  return place === '-:-' ? data.serviceId : `${data.serviceId}:${place}`;
};

const names = { select: { id: true, name: true } };
const limits = { services: names, countries: names, states: names };
const LIMITED = ['options', 'visaCategories', 'processingOptions', 'translationOptions'];
/** Turns lists of ids into relations. */
const withLinks =
  (relations) =>
  (data, { isNew }) => {
    const result = { ...data };
    for (const [key, relation] of Object.entries(relations)) {
      result[relation] = { [isNew ? 'connect' : 'set']: data[key].map((id) => ({ id })) };
      delete result[key];
    }
    return result;
  };
const LIMIT_LINKS = { serviceIds: 'services', countryIds: 'countries', stateIds: 'states' };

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
 * hasPlace:    can be limited to a destination and an issuing place, and filtered by them
 * hasContent:  is inherited: items of a more specific place replace those of the service
 * where:       limits the entry to some rows of its model
 * searchWhere: used instead of searchField when more than one column is searched
 * toItem:      changes an item before it is sent to the admin
 * conflict:    items of one service that may not be live together: find(items, changedIds) returns
 *              a pair or null, and describe(pair) the message
 * hasOrder:    the admin can put all items of a list in order at once
 * labelOf:     has a fixed value, which is made from this text when it is left empty
 * valueWithin: the values are unique only among items with the same value in this column
 * limitOf:     relations to options that are limited to the item. While there are any it cannot be
 *              deleted, because an option without limits would be offered everywhere.
 * protectedBy: a column. Items with something in it cannot be archived or deleted.
 * validate:    async rule for a form, which throws when it is broken: (input, id)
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
      originCountries: idOnly,
      states: idOnly,
      cities: idOnly,
    },
    isTree: true,
    hasPublish: true,
    hasType: true,
    hasSlug: true,
    limitOf: LIMITED,
    toData: withLinks({
      countryIds: 'countries',
      originCountryIds: 'originCountries',
      stateIds: 'states',
      cityIds: 'cities',
    }),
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
    searchField: 'name',
    orderBy: [{ service: { sortOrder: 'asc' } }, { createdAt: 'asc' }],
    ...forPlace,
    include: { ...forPlace.include, processingOption: nameOf },
    hasPublish: true,
    conflict: { find: findConflict, describe: describeConflict },
    toData: ({ startsOn, endsOn, ...data }) => ({
      ...data,
      startsOn: toDate(startsOn),
      endsOn: toDate(endsOn),
    }),
    toItem: ({ startsOn, endsOn, ...rule }) => ({
      ...rule,
      startsOn: toDay(startsOn),
      endsOn: toDay(endsOn),
    }),
  },
  'processing-options': {
    model: 'legalizationProcessingOption',
    schema: schemas.processingOptionSchema,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
    include: limits,
    hasOrder: true,
    labelOf: ({ name }) => name,
    toData: withLinks(LIMIT_LINKS),
  },
  'processing-times': {
    model: 'legalizationProcessingTime',
    schema: schemas.processingTimeSchema,
    parentField: 'serviceId',
    orderBy: [
      { service: { sortOrder: 'asc' } },
      { processingOption: { sortOrder: 'asc' } },
      { createdAt: 'asc' },
    ],
    ...forPlace,
    include: { ...forPlace.include, processingOption: { select: { name: true, currency: true } } },
    toData: withPlaceKey,
  },
  mappings: {
    model: 'legalizationServiceMapping',
    schema: schemas.mappingSchema,
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, { country: { name: 'asc' } }],
    include: {
      service: {
        select: {
          name: true,
          slug: true,
          isActive: true,
          isPublished: true,
          category: { select: { isActive: true } },
          countries: idOnly,
          originCountries: idOnly,
          states: idOnly,
          cities: idOnly,
        },
      },
      country: placeState,
      originCountry: placeState,
      state: placeState,
      city: placeState,
      visaCategory: { select: { name: true, isActive: true } },
    },
    searchWhere: (q) => ({
      OR: ['service', 'country', 'originCountry', 'state', 'city', 'visaCategory'].map(
        (relation) => ({
          [relation]: { name: { contains: q } },
        }),
      ),
    }),
    hasPlace: true,
    hasPublish: true,
    toData: (data) => ({ ...data, scopeKey: mappingKey(data) }),
    toItem: ({ service, ...row }) => ({
      ...row,
      service: { name: service.name, slug: service.slug },
      hiddenBecause: whyHidden(service, row),
    }),
  },
  'visa-categories': {
    model: 'legalizationVisaCategory',
    schema: schemas.visaCategorySchema,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
    include: limits,
    hasOrder: true,
    labelOf: ({ name }) => name,
    toData: withLinks(LIMIT_LINKS),
  },
  translations: {
    model: 'legalizationTranslationOption',
    schema: schemas.translationOptionSchema,
    searchWhere: (q) => ({
      OR: ['sourceLanguage', 'targetLanguage'].map((relation) => ({
        [relation]: { label: { contains: q } },
      })),
    }),
    orderBy: [{ sortOrder: 'asc' }, { sourceLanguage: { label: 'asc' } }],
    include: { ...limits, sourceLanguage: labelOnly, targetLanguage: labelOnly },
    hasOrder: true,
    labelOf: ({ sourceLanguageId, targetLanguageId }) =>
      findTranslationName(sourceLanguageId, targetLanguageId),
    toData: withLinks(LIMIT_LINKS),
  },
  faqs: {
    model: 'legalizationFaq',
    schema: schemas.faqSchema,
    searchField: 'question',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('question')],
    ...forPlace,
  },
  reviews: {
    model: 'legalizationReview',
    schema: schemas.reviewSchema,
    searchField: 'customerName',
    parentField: 'serviceId',
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    ...forPlace,
  },
  seo: {
    model: 'legalizationSeo',
    schema: schemas.seoSchema,
    searchField: 'title',
    parentField: 'serviceId',
    orderBy: [{ title: 'asc' }],
    ...forPlace,
    toData: (data) => ({ ...data, pageKey: pageKey(data) }),
  },
  notifications: {
    model: 'legalizationNotification',
    schema: schemas.notificationSchema,
    searchField: 'subject',
    orderBy: [{ event: 'asc' }],
    isFixed: true,
    check: ({ event, isActive, recipient }) =>
      isToTeam(event) && isActive && !recipient
        ? { field: 'body.recipient', message: 'Enter the email address of your team' }
        : null,
  },
  sections: {
    model: 'legalizationPageSection',
    schema: schemas.sectionSchema,
    searchField: 'heading',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('heading')],
    where: { type: { not: 'STEPS' } },
    ...forPlace,
  },
  steps: {
    model: 'legalizationPageSection',
    schema: schemas.stepsSchema,
    searchField: 'heading',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('heading')],
    where: { type: 'STEPS' },
    ...forPlace,
  },
  heroes: {
    model: 'legalizationHero',
    schema: schemas.heroSchema,
    searchField: 'title',
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, { createdAt: 'asc' }],
    ...forPlace,
    toData: withPlaceKey,
  },
  documents: {
    model: 'legalizationDocument',
    schema: schemas.documentSchema,
    searchField: 'name',
    parentField: 'serviceId',
    orderBy: [{ service: { sortOrder: 'asc' } }, ...byOrderAnd('name')],
    ...forPlace,
  },
  fields: {
    model: 'legalizationField',
    schema: schemas.fieldSchema,
    searchField: 'label',
    parentField: 'serviceId',
    orderBy: [{ serviceId: 'asc' }, ...byOrderAnd('label')],
    ...forPlace,
    include: { ...forPlace.include, optionList: nameOf },
  },
  'option-lists': {
    model: 'legalizationOptionList',
    schema: schemas.optionListSchema,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
    include: { _count: { select: { options: true } } },
    hasOrder: true,
    protectedBy: 'key',
  },
  options: {
    model: 'legalizationOption',
    schema: schemas.optionSchema,
    searchField: 'label',
    parentField: 'optionListId',
    orderBy: [{ optionList: { name: 'asc' } }, ...byOrderAnd('label')],
    include: { optionList: nameOf, ...limits, dependsOn: { select: { id: true, label: true } } },
    hasOrder: true,
    labelOf: ({ label }) => label,
    valueWithin: 'optionListId',
    limitOf: ['dependents'],
    validate: checkDependencies,
    toData: withLinks({ ...LIMIT_LINKS, dependsOnIds: 'dependsOn' }),
  },
  countries: {
    model: 'country',
    schema: schemas.countrySchema,
    limitOf: LIMITED,
    searchField: 'name',
    orderBy: byOrderAnd('name'),
    hasSlug: true,
  },
  states: {
    model: 'state',
    schema: schemas.stateSchema,
    limitOf: LIMITED,
    searchField: 'name',
    parentField: 'countryId',
    orderBy: [{ country: { name: 'asc' } }, ...byOrderAnd('name')],
    include: { country: nameOf },
    hasSlug: true,
  },
  cities: {
    model: 'city',
    schema: schemas.citySchema,
    searchField: 'name',
    parentField: 'stateId',
    orderBy: [{ state: { name: 'asc' } }, ...byOrderAnd('name')],
    include: { state: { select: { name: true, slug: true } } },
    hasSlug: true,
  },
});
