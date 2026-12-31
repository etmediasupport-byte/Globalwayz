import { AppError } from '../../utils/AppError.js';
import { toDay } from '../../utils/days.js';
import { slugify } from '../../utils/slugify.js';
import { getPublishedSections } from '../cms/cms.published.js';
import { isBlock } from './forms.rules.js';
import { findPublishedForm, stepsFor } from './forms.published.js';
import { hasFee, isOptionOffered, toFieldOptions } from './legalization.options.js';
import {
  byCloseness,
  completeOrigin,
  offerOf,
  pickClosest,
  pickForPage,
  validMappings,
} from './legalization.places.js';
import { calculateQuote, getDestinations } from './legalization.pricing.js';
import * as repository from './legalization.repository.js';
import { MAIN_PAGE_KEY, RESOURCES } from './legalization.resources.js';

export const PAGE_SIZE = 25;

export const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'The requested resource was not found');

/** The address is right, but what it is about was taken offline or is not offered. */
const unavailable = () =>
  new AppError(404, 'PAGE_UNAVAILABLE', 'This page is not available at the moment');

export const toPage = ({ items, total }, page) => ({
  items,
  total,
  page,
  pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
});

// --- Admin ---

export function getResource(name) {
  if (!Object.hasOwn(RESOURCES, name)) throw notFound();
  return RESOURCES[name];
}

const STATUS_FILTERS = {
  active: { isActive: true },
  inactive: { isActive: false, archivedAt: null },
  archived: { archivedAt: { not: null } },
};
const PUBLISH_FILTERS = {
  published: { isPublished: true, archivedAt: null },
  draft: { isPublished: false, archivedAt: null },
};

const APPROVAL_FILTERS = Object.fromEntries(
  ['PENDING', 'APPROVED', 'REJECTED'].map((status) => [
    status.toLowerCase(),
    { status, archivedAt: null },
  ]),
);

const orNone = (value) => (value === 'none' ? null : value);

/** "none" asks for items that are not limited to a place of that kind. */
const placeFilter = (filters) =>
  Object.fromEntries(
    ['countryId', 'originCountryId', 'stateId']
      .filter((key) => filters[key])
      .map((key) => [key, orNone(filters[key])]),
  );

const toItem = (resource, item) => resource.toItem?.(item) ?? item;

export async function listItems(resource, { q, parentId, categoryId, status, type, page, ...filters }) {
  const { searchField, searchWhere, parentField, parentWhere, hasPublish } = resource;
  const { hasScope, hasApproval } = resource;
  const statusFilters = {
    ...STATUS_FILTERS,
    ...(hasPublish && PUBLISH_FILTERS),
    ...(hasApproval && APPROVAL_FILTERS),
  };
  const where = {
    ...resource.where,
    ...(resource.hasPlace && placeFilter(filters)),
    ...(hasScope && categoryId && { categoryId: orNone(categoryId) }),
    ...Object.fromEntries(
      Object.entries(resource.filters ?? {})
        .filter(([key]) => filters[key])
        .flatMap(([key, toWhere]) => Object.entries(toWhere(filters[key]))),
    ),
    ...(statusFilters[status] ?? { archivedAt: null }),
    ...(type && resource.hasType && { type }),
    ...(parentId && parentWhere?.(parentId)),
    ...(q && searchField && { [searchField]: { contains: q } }),
    ...(q && searchWhere?.(q)),
    ...(parentId && parentField && {
      [parentField]: hasScope || hasApproval ? orNone(parentId) : parentId,
    }),
  };
  const { items, total } = await repository.listItems(resource, {
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return toPage({ items: items.map((item) => toItem(resource, item)), total }, page);
}

const MAX_DEPTH = 10;

/** Stops an item from being nested inside itself, directly or through other items. */
async function assertValidParent(resource, id, parentId) {
  if (!resource.isTree) return;
  let current = parentId;
  for (let depth = 0; current; depth += 1) {
    if (current === id || depth === MAX_DEPTH) {
      throw new AppError(422, 'VALIDATION_ERROR', 'Validation failed', [
        { field: 'body.parentId', message: 'An item cannot be nested inside itself' },
      ]);
    }
    current = (await repository.findItem(resource, current))?.parentId;
  }
}

/** Adds a number when the address is taken: birth-certificate, then birth-certificate-2. */
async function uniqueSlug(resource, name) {
  const base = slugify(name).slice(0, 110) || (resource.hasPublish ? 'service' : 'place');
  const taken = new Set(await repository.findSlugsLike(resource, base));
  if (!taken.has(base)) return base;
  let number = 2;
  while (taken.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

/** The items that an item is compared with, such as the options of the same list. */
const siblingsOf = ({ valueWithin: column }, input) => (column ? { [column]: input[column] } : {});

/** Adds a number when the value is taken, like uniqueSlug. */
async function uniqueValue(resource, input) {
  const base = slugify(await resource.labelOf(input)).slice(0, 50) || 'option';
  const taken = new Set(
    (await repository.findValuesLike(resource, base, siblingsOf(resource, input))).map((value) =>
      value.toLowerCase(),
    ),
  );
  if (!taken.has(base)) return base;
  let number = 2;
  while (taken.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

/** What is saved for the values of a form. */
export async function toData(resource, input, isNew) {
  const complete = resource.hasPlace ? await completeOrigin(input) : input;
  return resource.toData?.(complete, { isNew }) ?? complete;
}

async function findItem(resource, id) {
  const item = await repository.findItem(resource, id);
  if (!item) throw notFound();
  return item;
}

function assertNotArchived({ archivedAt }) {
  if (archivedAt) {
    throw new AppError(409, 'ARCHIVED', 'Restore this from the archive before changing it');
  }
}

function assertAllowed(resource, item) {
  const problem = resource.check?.(item);
  if (problem) throw new AppError(422, 'VALIDATION_ERROR', problem.message, [problem]);
}

/** Finds an item that may be changed, and checks it against the resource's own rule. */
async function findEditable(resource, id, changes) {
  const item = await findItem(resource, id);
  assertNotArchived(item);
  assertAllowed(resource, { ...item, ...changes });
  return item;
}

const assertNotFixed = (resource) => {
  if (resource.isFixed) throw notFound();
};

export async function createItem(resource, input) {
  assertNotFixed(resource);
  assertAllowed(resource, input);
  await assertValidParent(resource, null, input.parentId);
  await resource.validate?.(input, null);
  const data = await toData(resource, input, true);
  if (resource.labelOf) data.value ??= await uniqueValue(resource, input);
  if (resource.hasOrder) {
    data.sortOrder ??=
      (await repository.findLastPosition(resource, siblingsOf(resource, input))) + 1;
  }
  if (resource.hasSlug) data.slug ??= await uniqueSlug(resource, input.name);
  return repository.createItem(resource, data);
}

export async function updateItem(resource, id, values) {
  const current = await findEditable(resource, id, values);
  const input = resource.onlyFrom?.(values, current) ?? values;
  await assertValidParent(resource, id, input.parentId);
  await resource.validate?.(input, id);
  const data = await toData(resource, input, false);
  if (resource.labelOf) data.value ??= current.value; // Renaming does not change it.
  if (resource.hasOrder) data.sortOrder ??= current.sortOrder;
  if (resource.hasSlug) data.slug ??= current.slug; // Existing links keep working.
  return repository.updateItem(resource, id, data);
}

/** An approved item is active, and any other is not. */
const approvalData = (status) => ({ status, isActive: status === 'APPROVED' });

export async function setItemApproval(resource, id, status) {
  if (!resource.hasApproval) throw notFound();
  // What is not shown needs no complete record.
  if (status === 'APPROVED') await findEditable(resource, id, {});
  else assertNotArchived(await findItem(resource, id));
  return toItem(resource, await repository.updateItem(resource, id, approvalData(status)));
}

export async function setItemStatus(resource, id, isActive) {
  if (resource.hasApproval) throw notFound();
  await findEditable(resource, id, { isActive });
  return repository.updateItem(resource, id, { isActive });
}

export async function setItemPublished(resource, id, isPublished) {
  if (!resource.hasPublish) throw notFound();
  await findEditable(resource, id, { isPublished });
  return repository.updateItem(resource, id, { isPublished });
}

const BULK_CHANGES = {
  activate: () => ({ isActive: true }),
  deactivate: () => ({ isActive: false }),
  publish: () => ({ isPublished: true }),
  unpublish: () => ({ isPublished: false }),
  archive: ({ hasApproval }) => ({
    isActive: false,
    archivedAt: new Date(),
    ...(hasApproval && approvalData('PENDING')),
  }),
};
const APPROVAL_CHANGES = {
  approve: () => approvalData('APPROVED'),
  reject: () => approvalData('REJECTED'),
  archive: BULK_CHANGES.archive,
};

/** Changes several items at once and returns how many. Archived items are left alone. */
export async function changeItems(resource, { ids, action }) {
  assertNotFixed(resource);
  const change = (resource.hasApproval ? APPROVAL_CHANGES : BULK_CHANGES)[action];
  if (!change || (action.endsWith('publish') && !resource.hasPublish)) throw notFound();
  return repository.updateItems(
    resource,
    {
      id: { in: ids },
      archivedAt: null,
      ...(action === 'archive' && resource.protectedBy && { [resource.protectedBy]: null }),
      ...(action === 'approve' && resource.canApprove),
    },
    change(resource),
  );
}

/** One item, for its own admin page. */
export async function getItem(resource, id) {
  const { items } = await repository.listItems(resource, { where: { id }, skip: 0, take: 1 });
  if (items.length === 0) throw notFound();
  return toItem(resource, items[0]);
}

/** ids: all items of a list that are not archived, in their new order. */
export async function reorderItems(resource, ids) {
  if (!resource.hasOrder) throw notFound();
  await repository.reorderItems(resource, [...new Set(ids)]);
}

function assertNotProtected({ protectedBy }, item) {
  if (protectedBy && item[protectedBy]) {
    throw new AppError(409, 'PROTECTED', 'The website needs this. You can deactivate it instead.');
  }
}

/** Archiving also hides the item, and it stays hidden after it is restored. */
export async function setItemArchived(resource, id, isArchived) {
  assertNotFixed(resource);
  if (resource.protectedBy) assertNotProtected(resource, await findItem(resource, id));
  return repository.updateItem(resource, id, {
    archivedAt: isArchived ? new Date() : null,
    isActive: false,
    ...(resource.hasApproval && approvalData('PENDING')),
  });
}

export async function deleteItem(resource, id) {
  assertNotFixed(resource);
  const item = await findItem(resource, id);
  assertNotProtected(resource, item);
  if (!item.archivedAt) {
    throw new AppError(409, 'NOT_ARCHIVED', 'Archive this before deleting it');
  }
  if (resource.limitOf && (await repository.countLimited(resource, id)) > 0) {
    throw new AppError(
      409,
      'IN_USE',
      'Some dropdown options are limited to this. Change those options first, or keep it archived.',
    );
  }
  await repository.deleteItem(resource, id);
}

/** Names nested items by their full path, and sorts them so children follow their parent. */
function withPaths(items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const pathOf = ({ name, parentId }) =>
    byId.has(parentId) ? `${pathOf(byId.get(parentId))} › ${name}` : name;
  return items
    .map((item) => ({ ...item, label: item.name, name: pathOf(item) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const LANGUAGE_LIST = 'TRANSLATION_LANGUAGE';
const idsOf = (items) => items.map(({ id }) => id);

export async function getReferences() {
  const { services, categories, options, ...lists } = await repository.findReferences();
  const named = {
    ...lists,
    services: withPaths(services),
    categories: withPaths(categories),
    options: options.map(({ label, optionList, ...option }) => ({
      ...option,
      label,
      optionListId: optionList.id,
      name: `${optionList.name}: ${label}`,
    })),
    languages: options
      .filter(({ optionList }) => optionList.key === LANGUAGE_LIST)
      .map(({ id, label, isActive, archivedAt }) => ({ id, name: label, isActive, archivedAt })),
  };
  return Object.fromEntries(
    Object.entries(named).map(([key, items]) => [
      key,
      items.map(({ archivedAt, services: limit, countries, states, ...item }) => ({
        ...item,
        archivedAt,
        // Where an option is offered.
        ...(limit && {
          serviceIds: idsOf(limit),
          countryIds: idsOf(countries),
          stateIds: idsOf(states),
        }),
        name: archivedAt ? `${item.name} (archived)` : item.name,
      })),
    ]),
  );
}

export async function getStatistics() {
  const { applications, ...counts } = await repository.countStatistics();
  return {
    totalServices: counts.services,
    activeCountries: counts.countries,
    activeStates: counts.states,
    totalEnquiries: counts.enquiries,
    pendingApplications: applications.NEW ?? 0,
    processingApplications: (applications.WAITING ?? 0) + (applications.WORKING ?? 0),
    completedApplications: applications.COMPLETED ?? 0,
  };
}

/** isPriced: an answer can cost extra, so the calculator asks it in any case. */
function toFormField({ optionList, ...field }, choices) {
  const options = toFieldOptions(optionList, choices);
  return { ...field, options, isPriced: options.some(hasFee) };
}

/** Questions for every service come first in any case; a service's own questions are inherited. */
export async function getFormFields(serviceId, choices) {
  const fields = await repository.findActiveFields(serviceId, choices);
  if (!serviceId) return fields.map((field) => toFormField(field));
  const own = new Set(pickClosest(fields.filter((field) => field.serviceId)));
  return (
    fields
      .filter((field) => !field.serviceId || own.has(field))
      .map((field) => toFormField(field, { ...choices, serviceId }))
      // Nothing can be chosen here, so there is nothing to ask.
      .filter(({ type, options }) => type !== 'SELECT' || options.length > 0)
  );
}

/** The questions that the calculator asks already. The application form asks the rest. */
export const getCalculatorFields = async (serviceId, choices) =>
  (await getFormFields(serviceId, choices)).filter(
    ({ isInCalculator, isPriced }) => isInCalculator || isPriced,
  );

// --- Public ---

export async function getOverview() {
  const [services, categories, offers, sections, records, reviews, seo] = await Promise.all([
    repository.findVisibleServices(),
    repository.findActiveCategories(),
    repository.findVisibleOffers({}),
    repository.findMainSections(),
    getRecords(),
    findReviews([{}]),
    repository.findActiveSeo(MAIN_PAGE_KEY),
  ]);
  const { steps, faqs } = records;
  const destinations = await getDestinations(offers);
  return { services, categories, destinations, sections, steps, faqs, reviews, meta: toMeta(seo) };
}

const toMeta = (seo) =>
  seo && { title: seo.title, description: seo.description, isIndexed: seo.isIndexed };

export async function findPublicService(slug) {
  const service = await repository.findVisibleServiceBySlug(slug);
  if (service) return service;
  throw (await repository.isWithdrawnService(slug)) ? unavailable() : notFound();
}

const originName = ({ city, state, originCountry }) =>
  [city, state, originCountry]
    .filter(Boolean)
    .map(({ name }) => name)
    .join(', ');

/** The last part of a combination's address, such as "france/india/kerala". */
const placePath = ({ country, originCountry, state, city }) =>
  [country, originCountry, state, city]
    .filter(Boolean)
    .map(({ slug }) => slug)
    .join('/');

/**
 * Finds a service, and the places when the address names a combination. Throws when any of them,
 * or the combination itself, is not published, active and valid.
 */
async function findPage(slug, address) {
  const service = await findPublicService(slug);
  const offer = await repository.findOffer(service.id);
  if (!Object.values(address).some(Boolean)) return { service, offer, places: null, choices: {} };

  const places = await repository.findPlaces(address);
  const { country, originCountry, state, city } = places;
  const isFound =
    country &&
    Boolean(address.originCountry) === Boolean(originCountry) &&
    Boolean(address.state) === Boolean(state) &&
    Boolean(address.city) === Boolean(city) &&
    (!state || state.countryId === originCountry?.id) &&
    (!city || city.stateId === state?.id);
  if (!isFound) {
    throw (await repository.areKnownPlaces(address)) ? unavailable() : notFound();
  }

  const choices = {
    countryId: country.id,
    originCountryId: originCountry?.id ?? null,
    stateId: state?.id ?? null,
    cityId: city?.id ?? null,
  };
  if (!offer.hasMappings || !offerOf(offer)(choices)) throw unavailable();
  return { service, offer, places, choices };
}

async function pageMeta({ service, places, choices }) {
  const seo = pickClosest(await repository.findServiceSeo(service.id, choices))[0];
  if (seo) return toMeta(seo);
  const origin = places && originName(places);
  const title = [
    service.name,
    places?.country && ` for ${places.country.name}`,
    origin && `, issued in ${origin}`,
  ];
  return {
    title: `${title.filter(Boolean).join('')} | Globalwayz`,
    description: service.summary,
    isIndexed: true,
  };
}

/** Each part comes from the most specific place that fills it in, and last from the service. */
function mergeHero({ name, summary, description, heroImage }, heroes) {
  const levels = [...byCloseness(heroes), { title: name, summary, description, image: heroImage }];
  const part = (key) => levels.find((level) => level[key])?.[key] ?? null;
  return {
    title: part('title'),
    summary: part('summary'),
    description: part('description'),
    image: part('image'),
  };
}

/** Links to the destinations of a service, or from a combination to its more specific ones. */
function linkedCombinations(offer, places) {
  const links = new Map();
  const start = places && `${placePath(places)}/`;
  for (const row of validMappings(offer)) {
    const { name, isoCode, flag, slug, sortOrder } = row.country;
    if (!places) {
      links.set(slug, { path: slug, name, isoCode, flag, sortOrder });
    } else if (placePath(row).startsWith(start)) {
      links.set(placePath(row), { path: placePath(row), name: originName(row), sortOrder: 0 });
    }
  }
  return [...links.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(({ path, name, isoCode, flag }) => ({ path, name, isoCode, flag }));
}

/** Adds the services chosen for a section. Those that customers cannot see are left out. */
async function withServices(sections) {
  const chosen = sections.flatMap(({ serviceIds = [] }) => serviceIds);
  if (chosen.length === 0) return sections;
  const visible = new Map(
    (await repository.findVisibleServices()).map((service) => [service.id, service]),
  );
  return sections.map((section) =>
    section.serviceIds
      ? { ...section, services: section.serviceIds.map((id) => visible.get(id)).filter(Boolean) }
      : section,
  );
}

export async function getServicePage(slug, address = {}) {
  const found = await findPage(slug, address);
  const target = { kind: 'SERVICE', serviceId: found.service.id, ...found.choices };
  return toServicePage(found, getPublishedSections(target));
}

/** Works for any service and place, also for an issuing place without a destination. */
export async function previewServicePage(target, sections) {
  const { serviceId, countryId, originCountryId, stateId, cityId } = target;
  const choices = { countryId, originCountryId, stateId, cityId };
  const hasPlaces = Object.values(choices).some(Boolean);
  const [service, offer, places] = await Promise.all([
    repository.findServiceById(serviceId),
    repository.findOffer(serviceId),
    hasPlaces ? repository.findPlacesById(choices) : null,
  ]);
  return toServicePage({ service, offer, places, choices: hasPlaces ? choices : {} }, sections);
}

const offeredPlaces = (isOffered, { countries, states }) => ({
  countries: countries.filter(({ id }) => isOffered({ countryId: id })),
  originCountries: countries.filter(({ id }) => isOffered({ originCountryId: id })),
  states: states.filter(({ id, countryId }) =>
    isOffered({ originCountryId: countryId, stateId: id }),
  ),
});

/** What customers may know about an option. Those that an option does not have stay empty. */
const toChoice = ({ id, name, description, extraFee, extraFeePer, currency }) => ({
  id,
  name,
  description,
  extraFee,
  extraFeePer,
  currency,
});

/** What customers can choose for a service. The options also depend on the places chosen so far. */
export async function getOffered(serviceId, choices) {
  const [offer, lists] = await Promise.all([
    repository.findOffer(serviceId),
    repository.findActiveChoices(),
  ]);
  const isOffered = offerOf(offer);
  const { countryId, originCountryId, stateId, cityId } = choices;
  const places = { countryId, originCountryId, stateId, cityId };
  const optionsOf = (options) =>
    options.filter((option) => isOptionOffered(option, { ...choices, serviceId })).map(toChoice);
  return {
    ...offeredPlaces(isOffered, lists),
    visaCategories: optionsOf(lists.visaCategories).filter(({ id }) =>
      isOffered({ ...places, visaCategoryId: id }),
    ),
    translationOptions: optionsOf(lists.translationOptions),
  };
}

/** What the application form asks, for the list on the service page. */
async function askedFields(serviceId, choices) {
  const form = await findPublishedForm({ ...choices, serviceId });
  if (!form) return getFormFields(serviceId, choices);
  return stepsFor(form.steps, serviceId).flatMap(({ visibleWhen, fields }) =>
    fields
      .filter((field) => !isBlock(field))
      .map(({ id, type, label, helpText, isRequired, visibleWhen: own }) => ({
        id,
        type,
        label,
        helpText,
        isRequired: isRequired && !visibleWhen && !own,
      })),
  );
}

/** The address of a service from a place page. Only one with combinations has a page for the place. */
const toServiceLink = ({ id, name, icon, type, summary, slug, hasMappings }, destination) => ({
  id,
  name,
  icon,
  type,
  summary,
  slug: destination && hasMappings ? `${slug}/${destination.slug}` : slug,
});

const MAX_RELATED = 6;

/** Other services of the same category that are offered for the same places. */
async function relatedServices({ id, categoryId }, places, choices) {
  const offers = await repository.findVisibleOffers(choices);
  return offers
    .filter((offer) => offer.categoryId === categoryId && offer.id !== id && offer.parentId !== id)
    .filter((offer) => offerOf(offer)(choices))
    .slice(0, MAX_RELATED)
    .map((offer) => toServiceLink(offer, places?.country));
}

// --- Questions, steps, documents and reviews ---

/** The category of a service and those above it, closest first. */
async function categoryPath(categoryId) {
  if (!categoryId) return [];
  const parents = new Map(
    (await repository.findCategoryParents()).map(({ id, parentId }) => [id, parentId]),
  );
  const path = [];
  for (let id = categoryId; id && !path.includes(id); id = parents.get(id)) path.push(id);
  return path;
}

const SCOPE_KEYS = ['serviceId', 'categoryId', 'countryId', 'originCountryId', 'stateId'];
const withoutScope = (record) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => !SCOPE_KEYS.includes(key)));

/** The closest records of each kind for a service, a place, both, or the main page. */
async function getRecords({ service, choices = {}, withDrafts = false } = {}) {
  const categoryIds = await categoryPath(service?.categoryId);
  const records = await repository.findRecords(
    { serviceId: service?.id, categoryIds, choices },
    { withDrafts },
  );
  return Object.fromEntries(
    Object.entries(records).map(([kind, rows]) => [
      kind,
      pickForPage(rows, categoryIds).map(withoutScope),
    ]),
  );
}

const MAX_REVIEWS = 12;
/** Reviews that are about no service and no place. */
const GENERAL_REVIEWS = {
  serviceId: null,
  countryId: null,
  originCountryId: null,
  stateId: null,
};

const toPublicReview = ({ service, country, applicationId, reviewDate, ...review }) => ({
  id: review.id,
  customerName: review.customerName,
  image: review.image,
  rating: review.rating,
  text: review.text,
  reviewDate: toDay(reviewDate),
  // Only the link of a completed application proves that someone was a customer.
  isVerified: Boolean(applicationId),
  sourceName: review.sourceName,
  sourceUrl: review.sourceUrl,
  about: [service?.name, country?.name].filter(Boolean).join(', '),
});

/** The first of these conditions with any reviews. They say what they are about, so none is misleading. */
async function findReviews(conditions, { choices = {}, withDrafts = false } = {}) {
  for (const where of conditions) {
    const reviews = await repository.findReviews(where, { withDrafts });
    if (reviews.length === 0) continue;
    const isSamePlace = (review) =>
      Number(
        ['countryId', 'stateId'].some((key) => choices[key] && review[key] === choices[key]),
      );
    return reviews
      .toSorted((a, b) => isSamePlace(b) - isSamePlace(a))
      .slice(0, MAX_REVIEWS)
      .map(toPublicReview);
  }
  return [];
}

const placeReviews = ({ countryId, stateId }) =>
  stateId ? { stateId } : countryId ? { countryId } : {};
const reviewConditions = (serviceId, choices) =>
  serviceId
    ? [{ serviceId }, GENERAL_REVIEWS]
    : [placeReviews(choices), GENERAL_REVIEWS];

/** What customers see of one kind of record on a page. With drafts, what they would see. */
export async function previewRecords(name, { serviceId, withDrafts, ...place }) {
  const { hasScope, hasApproval } = getResource(name);
  if (!hasScope && !hasApproval) throw notFound();
  const options = { choices: await completeOrigin(place), withDrafts: withDrafts === 'true' };
  if (hasApproval) return findReviews(reviewConditions(serviceId, options.choices), options);
  const service = serviceId ? await repository.findServiceById(serviceId) : undefined;
  if (service === null) throw notFound();
  return (await getRecords({ service, ...options }))[name];
}

/** found: the result of findPage. sections: what to show, or a promise of it. */
async function toServicePage(found, sections) {
  const { service, offer, places, choices } = found;
  const [
    content,
    records,
    reviews,
    pageSections,
    quote,
    fields,
    lists,
    meta,
    related,
  ] = await Promise.all([
    repository.findServiceContent(service.id, choices),
    getRecords({ service, choices }),
    findReviews(reviewConditions(service.id, choices), { choices }),
    Promise.resolve(sections).then(withServices),
    calculateQuote(service.id, choices),
    askedFields(service.id, choices),
    repository.findActiveChoices(),
    pageMeta(found),
    relatedServices(service, places, choices),
  ]);
  const { parent, heroImage, ...details } = service;
  const isOffered = offerOf(offer);
  return {
    ...details,
    parent:
      parent?.isActive && parent.isPublished ? { name: parent.name, slug: parent.slug } : null,
    hero: mergeHero({ ...details, heroImage }, content.heroes),
    // null on the page of the service itself.
    place: places && {
      destination: places.country,
      originName: originName(places) || null,
      originPath:
        places.state &&
        [places.state, places.city]
          .filter(Boolean)
          .map((item) => item.slug)
          .join('/'),
      choices,
    },
    combinations: linkedCombinations(offer, places),
    // Made in the page builder: what is shown, and in which order. The rest is what it can show.
    pageSections,
    // The price and speeds before the customer chooses anything.
    quote,
    sections: pickClosest(content.sections),
    ...records,
    reviews,
    related,
    fields,
    ...offeredPlaces(isOffered, lists),
    cities: lists.cities.filter(({ id, stateId }) => isOffered({ stateId, cityId: id })),
    meta,
  };
}

export async function getQuote(slug, choices) {
  const { id } = await findPublicService(slug);
  return getEstimate(id, choices);
}

/** The price for some choices, and everything the calculator offers for them. */
export async function getEstimate(serviceId, choices) {
  const [quote, fields, { visaCategories, translationOptions }] = await Promise.all([
    calculateQuote(serviceId, choices),
    getCalculatorFields(serviceId, choices),
    getOffered(serviceId, choices),
  ]);
  return { quote, fields, visaCategories, translationOptions };
}

async function findPublicPlace(kind, slug) {
  const place = await repository.findPlacePage(kind, slug);
  if (place) return place;
  throw (await repository.isKnownPlace(kind, slug)) ? unavailable() : notFound();
}

const placeMeta = (kind, { name, description, seoTitle, seoDescription }) => ({
  title:
    seoTitle ??
    (kind === 'countries' ? `Documents for use in ${name}` : `Documents issued in ${name}`) +
      ' | Globalwayz',
  description: seoDescription ?? description?.slice(0, 160) ?? '',
  isIndexed: true,
});

const PLACE_KINDS = { countries: 'COUNTRY', states: 'STATE', cities: 'CITY' };
const PLACE_CHOICES = {
  countries: ({ id }) => ({ countryId: id }),
  states: ({ id, countryId }) => ({ originCountryId: countryId, stateId: id }),
  cities: ({ id, state }) => ({
    originCountryId: state.countryId,
    stateId: state.id,
    cityId: id,
  }),
};

/** A destination, or an issuing state or city, with the services offered for it. */
export async function getPlacePage(kind, slug) {
  const place = await findPublicPlace(kind, slug);
  const target = { kind: PLACE_KINDS[kind], ...PLACE_CHOICES[kind](place) };
  return toPlacePage(kind, place, getPublishedSections(target));
}

/** pageKind: COUNTRY, STATE or CITY. names: the place, under country, state or city. */
export async function previewPlacePage(pageKind, names, sections) {
  const kind = Object.keys(PLACE_KINDS).find((key) => PLACE_KINDS[key] === pageKind);
  const { id } = names[pageKind.toLowerCase()];
  return toPlacePage(kind, await repository.findPlacePageById(kind, id), sections);
}

async function toPlacePage(kind, { seoTitle, seoDescription, ...place }, sections) {
  const choices = PLACE_CHOICES[kind](place);
  const [offers, pageSections, records, reviews] = await Promise.all([
    repository.findVisibleOffers(choices),
    Promise.resolve(sections).then(withServices),
    getRecords({ choices }),
    findReviews(reviewConditions(null, choices), { choices }),
  ]);
  return {
    ...place,
    ...records,
    reviews,
    kind,
    pageSections,
    // What the cost calculator starts with.
    choices,
    services: offers
      .filter((offer) => offerOf(offer)(choices))
      .map((offer) => toServiceLink(offer, kind === 'countries' ? place : null)),
    meta: placeMeta(kind, { ...place, seoTitle, seoDescription }),
  };
}

const APPLY_META = {
  title: 'Apostille application | Globalwayz',
  description:
    'Choose your document and where you will use it, see the price and the time, and apply online.',
  isIndexed: true,
};
const CONTACT_META = {
  title: 'Contact us | Globalwayz',
  description: 'Ask us about apostille, attestation and legalization of your documents.',
  isIndexed: true,
};

const PAGE_META = [
  [/^\/apply$/, async () => APPLY_META],
  [/^\/contact$/, async () => CONTACT_META],
  // The page exists also without an SEO entry.
  [
    /^\/legalization$/,
    async () => toMeta(await repository.findActiveSeo(MAIN_PAGE_KEY)) ?? undefined,
  ],
  [
    /^\/legalization\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?$/,
    async (slug, destination, originCountry, state, city) =>
      pageMeta(await findPage(slug, { destination, originCountry, state, city })),
  ],
  [
    /^\/destinations\/([a-z0-9-]+)$/,
    async (slug) => placeMeta('countries', await findPublicPlace('countries', slug)),
  ],
  [
    /^\/issued-in\/([a-z0-9-]+)$/,
    async (slug) => placeMeta('states', await findPublicPlace('states', slug)),
  ],
  [
    /^\/issued-in\/[a-z0-9-]+\/([a-z0-9-]+)$/,
    async (slug) => placeMeta('cities', await findPublicPlace('cities', slug)),
  ],
];

/**
 * The title and description of a page address. null when there is no such page, and undefined for
 * addresses that are not kept in the database.
 */
export async function getPageMeta(pagePath) {
  const address = pagePath.replace(/\/$/, '');
  for (const [pattern, findMeta] of PAGE_META) {
    const match = pattern.exec(address);
    if (!match) continue;
    try {
      return await findMeta(...match.slice(1));
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 404) return null;
      throw error;
    }
  }
  return undefined;
}

const fits = (row, choices) =>
  ['countryId', 'originCountryId', 'stateId'].every((key) => !row[key] || row[key] === choices[key]);

/** "france/india/kerala" is also "france/india" and "france", each with the choices it stands for. */
function pagesOf(row) {
  const { country, originCountry, state, city } = row;
  const steps = [
    [{ country }, { countryId: row.countryId }],
    originCountry && [{ country, originCountry }, { originCountryId: row.originCountryId }],
    state && [{ country, originCountry, state }, { stateId: row.stateId }],
    city && [{ country, originCountry, state, city }, { cityId: row.cityId }],
  ].filter(Boolean);
  let choices = {};
  return steps.map(([places, added]) => {
    choices = { ...choices, ...added };
    return { path: placePath(places), choices };
  });
}

/** The address of every page that search engines may show. */
export async function getSitemapPaths() {
  const { services, countries, states, cities, seo } = await repository.findSitemap();
  const isIndexed = (serviceId, choices) =>
    pickClosest(seo.filter((row) => row.serviceId === serviceId && fits(row, choices)))[0]
      ?.isIndexed ?? true;
  const servicePaths = services.flatMap((service) => [
    ...(isIndexed(service.id, {}) ? [`/legalization/${service.slug}`] : []),
    ...(service.hasMappings ? validMappings(service) : [])
      .flatMap(pagesOf)
      .filter(({ choices }) => offerOf(service)(choices) && isIndexed(service.id, choices))
      .map(({ path }) => `/legalization/${service.slug}/${path}`),
  ]);
  return [
    ...new Set([
      '/',
      ...(isIndexed(null, {}) ? ['/legalization'] : []),
      '/apply',
      '/contact',
      ...servicePaths,
      ...countries.map(({ slug }) => `/destinations/${slug}`),
      ...states.map(({ slug }) => `/issued-in/${slug}`),
      ...cities.map(({ slug, state }) => `/issued-in/${state.slug}/${slug}`),
    ]),
  ];
}
