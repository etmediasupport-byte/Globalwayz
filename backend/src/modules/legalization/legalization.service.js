import { AppError } from '../../utils/AppError.js';
import { slugify } from '../../utils/slugify.js';
import { getPublishedSections } from '../cms/cms.published.js';
import {
  byCloseness,
  completeOrigin,
  offerOf,
  pickClosest,
  validMappings,
} from './legalization.places.js';
import { calculateQuote } from './legalization.pricing.js';
import * as repository from './legalization.repository.js';
import { MAIN_PAGE_KEY, RESOURCES } from './legalization.resources.js';

export const PAGE_SIZE = 25;

export const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'The requested resource was not found');

export const toPage = ({ items, total }, page) => ({
  items,
  total,
  page,
  pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
});

const translationName = ({ sourceLanguage, targetLanguage }) =>
  `${sourceLanguage} to ${targetLanguage}`;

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

/** "none" asks for items that are not limited to a place of that kind. */
const placeFilter = (filters) =>
  Object.fromEntries(
    ['countryId', 'originCountryId', 'stateId']
      .filter((key) => filters[key])
      .map((key) => [key, filters[key] === 'none' ? null : filters[key]]),
  );

const toItem = (resource, item) => resource.toItem?.(item) ?? item;

export async function listItems(resource, { q, parentId, status, type, page, ...filters }) {
  const { searchField, searchWhere, parentField, parentWhere, hasPublish } = resource;
  const statusFilters = { ...STATUS_FILTERS, ...(hasPublish && PUBLISH_FILTERS) };
  const where = {
    ...resource.where,
    ...(resource.hasPlace && placeFilter(filters)),
    ...(statusFilters[status] ?? { archivedAt: null }),
    ...(type && resource.hasType && { type }),
    ...(parentId && parentWhere?.(parentId)),
    ...(q && searchField && { [searchField]: { contains: q } }),
    ...(q && searchWhere?.(q)),
    ...(parentId && parentField && { [parentField]: parentId }),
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

/** Finds an item that may be changed, and checks it against the resource's own rule. */
async function findEditable(resource, id, changes) {
  const item = await findItem(resource, id);
  if (item.archivedAt) {
    throw new AppError(409, 'ARCHIVED', 'Restore this from the archive before changing it');
  }
  const problem = resource.check?.({ ...item, ...changes });
  if (problem) throw new AppError(422, 'VALIDATION_ERROR', problem.message, [problem]);
  return item;
}

const assertNotFixed = (resource) => {
  if (resource.isFixed) throw notFound();
};

export async function createItem(resource, input) {
  assertNotFixed(resource);
  await assertValidParent(resource, null, input.parentId);
  const data = await toData(resource, input, true);
  if (resource.hasSlug) data.slug ??= await uniqueSlug(resource, input.name);
  return repository.createItem(resource, data);
}

export async function updateItem(resource, id, input) {
  const current = await findEditable(resource, id, input);
  await assertValidParent(resource, id, input.parentId);
  const data = await toData(resource, input, false);
  if (resource.hasSlug) data.slug ??= current.slug; // Existing links keep working.
  return repository.updateItem(resource, id, data);
}

export async function setItemStatus(resource, id, isActive) {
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
  archive: () => ({ isActive: false, archivedAt: new Date() }),
};

/** Changes several items at once and returns how many. Archived items are left alone. */
export async function changeItems(resource, { ids, action }) {
  assertNotFixed(resource);
  if (action.endsWith('publish') && !resource.hasPublish) throw notFound();
  return repository.updateItems(
    resource,
    { id: { in: ids }, archivedAt: null },
    BULK_CHANGES[action](),
  );
}

/** One item, for its own admin page. */
export async function getItem(resource, id) {
  const { items } = await repository.listItems(resource, { where: { id }, skip: 0, take: 1 });
  if (items.length === 0) throw notFound();
  return toItem(resource, items[0]);
}

/** Archiving also hides the item, and it stays hidden after it is restored. */
export async function setItemArchived(resource, id, isArchived) {
  assertNotFixed(resource);
  return repository.updateItem(resource, id, {
    archivedAt: isArchived ? new Date() : null,
    isActive: false,
  });
}

export async function deleteItem(resource, id) {
  assertNotFixed(resource);
  const { archivedAt } = await findItem(resource, id);
  if (!archivedAt) throw new AppError(409, 'NOT_ARCHIVED', 'Archive this before deleting it');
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

export async function getReferences() {
  const { translationOptions, services, categories, ...lists } = await repository.findReferences();
  const named = {
    ...lists,
    services: withPaths(services),
    categories: withPaths(categories),
    translationOptions: translationOptions.map((option) => ({
      ...option,
      name: translationName(option),
    })),
  };
  return Object.fromEntries(
    Object.entries(named).map(([key, items]) => [
      key,
      items.map(({ archivedAt, ...item }) => ({
        ...item,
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
    pendingApplications: applications.PENDING ?? 0,
    processingApplications: applications.PROCESSING ?? 0,
    completedApplications: applications.COMPLETED ?? 0,
  };
}

const toFormField = ({ optionList, ...field }) => ({
  ...field,
  options: optionList?.options ?? [],
});

/** Questions for every service come first in any case; a service's own questions are inherited. */
export async function getFormFields(serviceId, choices) {
  const fields = await repository.findActiveFields(serviceId, choices);
  if (!serviceId) return fields.map(toFormField);
  const own = new Set(pickClosest(fields.filter((field) => field.serviceId)));
  return fields.filter((field) => !field.serviceId || own.has(field)).map(toFormField);
}

// --- Public ---

export async function getOverview() {
  const [services, categories, destinations, content, seo] = await Promise.all([
    repository.findVisibleServices(),
    repository.findActiveCategories(),
    repository.findDestinations(),
    repository.findMainContent(),
    repository.findActiveSeo(MAIN_PAGE_KEY),
  ]);
  return { services, categories, destinations, ...content, meta: toMeta(seo) };
}

const toMeta = (seo) =>
  seo && { title: seo.title, description: seo.description, isIndexed: seo.isIndexed };

export async function findPublicService(slug) {
  const service = await repository.findVisibleServiceBySlug(slug);
  if (!service) throw notFound();
  return service;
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
  if (!isFound) throw notFound();

  const choices = {
    countryId: country.id,
    originCountryId: originCountry?.id ?? null,
    stateId: state?.id ?? null,
    cityId: city?.id ?? null,
  };
  if (!offer.hasMappings || !offerOf(offer)(choices)) throw notFound();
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

/** Steps and other sections are inherited separately, and shown in their saved order. */
function mergeSections(sections) {
  const isSteps = ({ type }) => type === 'STEPS';
  const shown = new Set([
    ...pickClosest(sections.filter(isSteps)),
    ...pickClosest(sections.filter((section) => !isSteps(section))),
  ]);
  return sections.filter((section) => shown.has(section));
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

/** found: the result of findPage. sections: what to show, or a promise of it. */
async function toServicePage(found, sections) {
  const { service, offer, places, choices } = found;
  const [content, pageSections, quote, fields, lists, meta] = await Promise.all([
    repository.findServiceContent(service.id, choices),
    Promise.resolve(sections).then(withServices),
    calculateQuote(service.id, choices),
    getFormFields(service.id, choices),
    repository.findActiveChoices(),
    pageMeta(found),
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
    documents: pickClosest(content.documents),
    sections: mergeSections(content.sections),
    faqs: pickClosest(content.faqs),
    reviews: pickClosest(content.reviews),
    fields,
    countries: lists.countries.filter(({ id }) => isOffered({ countryId: id })),
    originCountries: lists.countries.filter(({ id }) => isOffered({ originCountryId: id })),
    states: lists.states.filter(({ id, countryId }) =>
      isOffered({ originCountryId: countryId, stateId: id }),
    ),
    cities: lists.cities.filter(({ id, stateId }) => isOffered({ stateId, cityId: id })),
    visaCategories: lists.visaCategories.filter(({ id }) => isOffered({ visaCategoryId: id })),
    translationOptions: lists.translationOptions.map((option) => ({
      id: option.id,
      name: translationName(option),
      pricePerPage: option.pricePerPage,
    })),
    meta,
  };
}

export async function getQuote(slug, choices) {
  const { id } = await findPublicService(slug);
  return calculateQuote(id, choices);
}

async function findPublicPlace(kind, slug) {
  const place = await repository.findPlacePage(kind, slug);
  if (!place) throw notFound();
  return place;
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
  const [offers, pageSections] = await Promise.all([
    repository.findVisibleOffers(choices),
    Promise.resolve(sections).then(withServices),
  ]);
  return {
    ...place,
    kind,
    pageSections,
    // What the cost calculator starts with.
    choices,
    services: offers
      .filter((offer) => offerOf(offer)(choices))
      .map(({ id, name, slug: serviceSlug, icon, type, summary, hasMappings }) => ({
        id,
        name,
        icon,
        type,
        summary,
        // Only a service with combinations has a page for this destination.
        slug: kind === 'countries' && hasMappings ? `${serviceSlug}/${place.slug}` : serviceSlug,
      })),
    meta: placeMeta(kind, { ...place, seoTitle, seoDescription }),
  };
}

const PAGE_META = [
  [/^\/legalization$/, async () => toMeta(await repository.findActiveSeo(MAIN_PAGE_KEY))],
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

/** The title and description of a page address, or null to keep the website's defaults. */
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
  return null;
}
