import { getPrisma } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';

const ACTIVE = { isActive: true };
const BY_ORDER = [{ sortOrder: 'asc' }, { name: 'asc' }];
const ID_AND_NAME = { id: true, name: true };
const VISIBLE_SERVICE = { ...ACTIVE, isPublished: true, category: ACTIVE };

// --- Admin: any entry of RESOURCES ---

export async function listItems({ model, include, orderBy }, { where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    // The id makes the order stable, so no row is repeated or skipped between pages.
    prisma[model].findMany({ where, include, orderBy: [...orderBy, { id: 'asc' }], skip, take }),
    prisma[model].count({ where }),
  ]);
  return { items, total };
}

export async function findItem({ model }, id) {
  const prisma = await getPrisma();
  return prisma[model].findUnique({ where: { id } });
}

/**
 * Runs change(db), which returns [the result, the ids it changed]. When the resource has conflicts,
 * the change is undone if it causes one. The services stay locked until then, so two people saving
 * at the same time cannot cause one either.
 */
async function withoutConflict({ model, conflict }, findServiceIds, change) {
  const prisma = await getPrisma();
  if (!conflict) return (await change(prisma))[0];

  // Always locked in the same order, so that two changes never wait for each other.
  const serviceIds = [...new Set(await findServiceIds(prisma))].sort();
  return prisma.$transaction(async (tx) => {
    for (const id of serviceIds) {
      await tx.$queryRaw`SELECT id FROM legalization_services WHERE id = ${id} FOR UPDATE`;
    }
    const [result, ids] = await change(tx);
    const rows = await tx[model].findMany({ where: { serviceId: { in: serviceIds }, ...ACTIVE } });
    const problem = conflict.find(rows, ids);
    if (problem) throw new AppError(409, 'CONFLICT', conflict.describe(problem));
    return result;
  });
}

const serviceIdsOf = (model, where) => async (prisma) =>
  (await prisma[model].findMany({ where, select: { serviceId: true } })).map(
    ({ serviceId }) => serviceId,
  );

export async function createItem(resource, data) {
  return withoutConflict(resource, () => [data.serviceId], async (db) => {
    const item = await db[resource.model].create({ data, include: resource.include });
    return [item, [item.id]];
  });
}

export async function updateItem(resource, id, data) {
  const { model, include } = resource;
  const findServiceIds = data.serviceId ? () => [data.serviceId] : serviceIdsOf(model, { id });
  return withoutConflict(resource, findServiceIds, async (db) => [
    await db[model].update({ where: { id }, data, include }),
    [id],
  ]);
}

export async function deleteItem({ model }, id) {
  const prisma = await getPrisma();
  await prisma[model].delete({ where: { id } });
}

/** where: must select the items by { id: { in: [...] } } */
export async function updateItems(resource, where, data) {
  const { model } = resource;
  return withoutConflict(resource, serviceIdsOf(model, where), async (db) => {
    const { count } = await db[model].updateMany({ where, data });
    return [count, where.id.in];
  });
}

export async function findSlugsLike({ model }, start) {
  const prisma = await getPrisma();
  const rows = await prisma[model].findMany({
    where: { slug: { startsWith: start } },
    select: { slug: true },
  });
  return rows.map(({ slug }) => slug);
}

/** Everything the dropdowns in the admin forms offer, including inactive and archived items. */
export async function findReferences() {
  const prisma = await getPrisma();
  const byName = {
    select: { ...ID_AND_NAME, isActive: true, archivedAt: true },
    orderBy: { name: 'asc' },
  };
  const tree = { ...byName, select: { ...byName.select, parentId: true } };
  const [
    services,
    categories,
    countries,
    states,
    cities,
    visaCategories,
    optionLists,
    processingOptions,
    translationOptions,
  ] = await Promise.all([
    prisma.legalizationService.findMany(tree),
    prisma.legalizationCategory.findMany(tree),
    prisma.country.findMany(byName),
    prisma.state.findMany({ ...byName, select: { ...byName.select, countryId: true } }),
    prisma.city.findMany({ ...byName, select: { ...byName.select, stateId: true } }),
    prisma.legalizationVisaCategory.findMany(byName),
    prisma.legalizationOptionList.findMany(byName),
    prisma.legalizationProcessingOption.findMany({
      select: {
        ...byName.select,
        isForAllServices: true,
        // Where a service or place changes it, so that forms offer only what is available.
        times: {
          where: ACTIVE,
          select: {
            isAvailable: true,
            serviceId: true,
            countryId: true,
            originCountryId: true,
            stateId: true,
          },
        },
      },
      orderBy: BY_ORDER,
    }),
    prisma.legalizationTranslationOption.findMany({
      select: { id: true, sourceLanguage: true, targetLanguage: true, archivedAt: true },
      orderBy: { sourceLanguage: 'asc' },
    }),
  ]);
  return {
    services,
    categories,
    countries,
    states,
    cities,
    visaCategories,
    optionLists,
    processingOptions,
    translationOptions,
  };
}

export async function countStatistics() {
  const prisma = await getPrisma();
  const kept = { archivedAt: null };
  const [services, countries, states, enquiries, byStatus] = await Promise.all([
    prisma.legalizationService.count({ where: kept }),
    prisma.country.count({ where: ACTIVE }),
    prisma.state.count({ where: ACTIVE }),
    prisma.legalizationEnquiry.count({ where: kept }),
    prisma.legalizationApplication.groupBy({
      by: ['status'],
      where: kept,
      _count: { _all: true },
    }),
  ]);
  const applications = Object.fromEntries(
    byStatus.map(({ status, _count }) => [status, _count._all]),
  );
  return { services, countries, states, enquiries, applications };
}

// --- Admin: combinations and their content ---

/** How many active items of a service each matching place has. */
export async function countByPlace({ model, where }, serviceId, choices) {
  const prisma = await getPrisma();
  const groups = await prisma[model].groupBy({
    by: ['countryId', 'originCountryId', 'stateId'],
    where: { ...where, ...ACTIVE, serviceId, ...forPlace(choices) },
    _count: { _all: true },
  });
  return groups.map(({ _count, ...place }) => ({ ...place, count: _count._all }));
}

export async function countItems({ model }, where) {
  const prisma = await getPrisma();
  return prisma[model].count({ where });
}

/** Whole rows, ready to be copied. */
export async function findRows({ model }, where) {
  const prisma = await getPrisma();
  return prisma[model].findMany({ where });
}

const ROWS_PER_QUERY = 500;

/** Saves rows of one or more resources together, and returns how many were added. */
export async function createRows(entries, { skipDuplicates = false } = {}) {
  const prisma = await getPrisma();
  const queries = entries.flatMap(({ resource, rows }) =>
    Array.from({ length: Math.ceil(rows.length / ROWS_PER_QUERY) }, (_, index) =>
      prisma[resource.model].createMany({
        data: rows.slice(index * ROWS_PER_QUERY, (index + 1) * ROWS_PER_QUERY),
        skipDuplicates,
      }),
    ),
  );
  const results = await prisma.$transaction(queries);
  return results.reduce((total, { count }) => total + count, 0);
}

// --- Prices and availability ---

const ids = { select: { id: true } };
const place = { select: { id: true, name: true, slug: true, isActive: true } };

/** The part of a query that keeps rows for these choices: each part must match, or be empty. */
const matching = (choices, keys) => ({
  AND: keys.map((key) => ({
    OR: [{ [key]: null }, ...(choices[key] ? [{ [key]: choices[key] }] : [])],
  })),
});
const forPlace = (choices) => matching(choices, ['countryId', 'originCountryId', 'stateId']);

const offerSelect = (choices) => ({
  id: true,
  isActive: true,
  isPublished: true,
  category: { select: { isActive: true } },
  countries: ids,
  originCountries: ids,
  states: ids,
  cities: ids,
  _count: { select: { mappings: { where: { archivedAt: null } } } },
  mappings: {
    // A choice that was not made yet never leaves a combination out.
    where: {
      archivedAt: null,
      AND: ['countryId', 'originCountryId', 'stateId', 'cityId', 'visaCategoryId']
        .filter((key) => choices[key])
        .map((key) =>
          key === 'countryId'
            ? { countryId: choices.countryId }
            : { OR: [{ [key]: null }, { [key]: choices[key] }] },
        ),
    },
    select: {
      countryId: true,
      originCountryId: true,
      stateId: true,
      cityId: true,
      visaCategoryId: true,
      isActive: true,
      isPublished: true,
      country: { select: { ...place.select, isoCode: true, flag: true, sortOrder: true } },
      originCountry: place,
      state: place,
      city: place,
      visaCategory: { select: { name: true, isActive: true } },
    },
  },
});
const toOffer = ({ _count, ...service }) => ({ ...service, hasMappings: _count.mappings > 0 });

/** Where a service is offered: its own lists, and its combinations that match the choices. */
export async function findOffer(serviceId, choices = {}) {
  const prisma = await getPrisma();
  const service = await prisma.legalizationService.findUnique({
    where: { id: serviceId },
    select: offerSelect(choices),
  });
  return service && toOffer(service);
}

export async function findVisibleOffers(choices) {
  const prisma = await getPrisma();
  const services = await prisma.legalizationService.findMany({
    where: VISIBLE_SERVICE,
    select: { ...SERVICE_CARD, ...offerSelect(choices) },
    orderBy: BY_ORDER,
  });
  return services.map(toOffer);
}

export async function findState(id) {
  const prisma = await getPrisma();
  return prisma.state.findUnique({ where: { id }, select: { id: true, countryId: true } });
}

export async function findCity(id) {
  const prisma = await getPrisma();
  return prisma.city.findUnique({ where: { id }, select: { id: true, stateId: true } });
}

const NAME = { select: { name: true } };

/** withDrafts: every rule that is not archived, also those customers cannot see. */
export async function findMatchingPrices(serviceId, choices, { withDrafts = false } = {}) {
  const prisma = await getPrisma();
  return prisma.legalizationPrice.findMany({
    where: {
      ...(withDrafts ? { archivedAt: null } : { ...ACTIVE, isPublished: true }),
      serviceId,
      ...forPlace(choices),
    },
    include: {
      service: NAME,
      country: NAME,
      originCountry: NAME,
      state: NAME,
      processingOption: NAME,
    },
  });
}

export async function findActiveProcessingOptions() {
  const prisma = await getPrisma();
  return prisma.legalizationProcessingOption.findMany({ where: ACTIVE, orderBy: BY_ORDER });
}

export async function findMatchingProcessingTimes(serviceId, choices) {
  const prisma = await getPrisma();
  return prisma.legalizationProcessingTime.findMany({
    where: { ...ACTIVE, serviceId, ...forPlace(choices) },
  });
}

export async function findActiveTranslationOption(id) {
  const prisma = await getPrisma();
  return prisma.legalizationTranslationOption.findFirst({ where: { ...ACTIVE, id } });
}

export async function findActiveNotification(event) {
  const prisma = await getPrisma();
  return prisma.legalizationNotification.findFirst({ where: { ...ACTIVE, event } });
}

// --- Public: active items only ---

const SERVICE_CARD = {
  ...ID_AND_NAME,
  slug: true,
  type: true,
  summary: true,
  icon: true,
  thumbnail: true,
  categoryId: true,
  parentId: true,
  isFeatured: true,
  showInNav: true,
};

export async function findVisibleServices() {
  const prisma = await getPrisma();
  return prisma.legalizationService.findMany({
    where: VISIBLE_SERVICE,
    select: SERVICE_CARD,
    orderBy: BY_ORDER,
  });
}

export async function findActiveCategories() {
  const prisma = await getPrisma();
  return prisma.legalizationCategory.findMany({
    where: ACTIVE,
    select: { ...ID_AND_NAME, description: true, parentId: true },
    orderBy: BY_ORDER,
  });
}

const CONTENT_ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];
const PLACE_KEYS = { countryId: true, originCountryId: true, stateId: true };
const SECTION = { id: true, type: true, heading: true, body: true, items: true };
const FAQ = { id: true, question: true, answer: true };
const REVIEW = { id: true, customerName: true, rating: true, text: true };

export async function findMainContent() {
  const prisma = await getPrisma();
  const query = (select) => ({
    where: { ...ACTIVE, serviceId: null },
    select,
    orderBy: CONTENT_ORDER,
  });
  const [sections, faqs, reviews] = await Promise.all([
    prisma.legalizationPageSection.findMany(query(SECTION)),
    prisma.legalizationFaq.findMany(query(FAQ)),
    prisma.legalizationReview.findMany(query(REVIEW)),
  ]);
  return { sections, faqs, reviews };
}

/** Content of every level that applies to the choices. The service picks which level to show. */
export async function findServiceContent(serviceId, choices) {
  const prisma = await getPrisma();
  const where = { ...ACTIVE, serviceId, ...forPlace(choices) };
  const query = (select) => ({
    where,
    select: { ...select, ...PLACE_KEYS },
    orderBy: CONTENT_ORDER,
  });
  const [heroes, documents, sections, faqs, reviews] = await Promise.all([
    prisma.legalizationHero.findMany({ where }),
    prisma.legalizationDocument.findMany(
      query({ id: true, name: true, description: true, isRequired: true }),
    ),
    prisma.legalizationPageSection.findMany(query(SECTION)),
    prisma.legalizationFaq.findMany(query(FAQ)),
    prisma.legalizationReview.findMany(query(REVIEW)),
  ]);
  return { heroes, documents, sections, faqs, reviews };
}

export async function findServiceSeo(serviceId, choices) {
  const prisma = await getPrisma();
  return prisma.legalizationSeo.findMany({
    where: { ...ACTIVE, serviceId, ...forPlace(choices) },
  });
}

const DESTINATION = {
  ...ID_AND_NAME,
  slug: true,
  isoCode: true,
  flag: true,
  image: true,
  requirements: true,
  legalizationType: true,
};
const ORIGIN = { ...ID_AND_NAME, slug: true };

/** The active places of a combination's address. A place that was not asked for is null. */
export async function findPlaces({ destination, originCountry, state, city }) {
  const prisma = await getPrisma();
  const find = (model, slug, select) =>
    slug ? prisma[model].findFirst({ where: { ...ACTIVE, slug }, select }) : null;
  const [country, origin, originState, originCity] = await Promise.all([
    find('country', destination, DESTINATION),
    find('country', originCountry, ORIGIN),
    find('state', state, { ...ORIGIN, countryId: true }),
    find('city', city, { ...ORIGIN, stateId: true }),
  ]);
  return { country, originCountry: origin, state: originState, city: originCity };
}

/** The same places by id, whether or not they are active. For previews in the dashboard. */
export async function findPlacesById({ countryId, originCountryId, stateId, cityId }) {
  const prisma = await getPrisma();
  const find = (model, id, select) =>
    id ? prisma[model].findUnique({ where: { id }, select }) : null;
  const [country, originCountry, state, city] = await Promise.all([
    find('country', countryId, DESTINATION),
    find('country', originCountryId, ORIGIN),
    find('state', stateId, ORIGIN),
    find('city', cityId, ORIGIN),
  ]);
  return { country, originCountry, state, city };
}

const PLACE_PAGE = {
  ...ID_AND_NAME,
  slug: true,
  description: true,
  image: true,
  seoTitle: true,
  seoDescription: true,
};
const PLACE_PAGES = {
  countries: {
    model: 'country',
    where: ACTIVE,
    select: {
      ...PLACE_PAGE,
      isoCode: true,
      flag: true,
      requirements: true,
      legalizationType: true,
    },
  },
  states: {
    model: 'state',
    where: { ...ACTIVE, country: ACTIVE },
    select: {
      ...PLACE_PAGE,
      countryId: true,
      country: { select: ORIGIN },
      cities: { where: ACTIVE, select: ORIGIN, orderBy: BY_ORDER },
    },
  },
  cities: {
    model: 'city',
    where: { ...ACTIVE, state: { ...ACTIVE, country: ACTIVE } },
    select: {
      ...PLACE_PAGE,
      stateId: true,
      state: { select: { ...ORIGIN, countryId: true, country: { select: ORIGIN } } },
    },
  },
};

/** kind: countries, states or cities */
export async function findPlacePage(kind, slug) {
  const prisma = await getPrisma();
  const { model, where, select } = PLACE_PAGES[kind];
  return prisma[model].findFirst({ where: { ...where, slug }, select });
}

/** Whether or not it is active. For previews in the dashboard. */
export async function findPlacePageById(kind, id) {
  const prisma = await getPrisma();
  const { model, select } = PLACE_PAGES[kind];
  return prisma[model].findUnique({ where: { id }, select });
}

/** Active countries that are the destination of a published combination of a visible service. */
export async function findDestinations() {
  const prisma = await getPrisma();
  const pairs = await prisma.legalizationServiceMapping.groupBy({
    by: ['countryId', 'serviceId'],
    where: { ...ACTIVE, isPublished: true, country: ACTIVE, service: VISIBLE_SERVICE },
  });
  if (pairs.length === 0) return [];
  const [services, countries] = await Promise.all([
    prisma.legalizationService.findMany({
      where: { id: { in: [...new Set(pairs.map(({ serviceId }) => serviceId))] } },
      select: { id: true, countries: ids },
    }),
    prisma.country.findMany({
      where: { id: { in: [...new Set(pairs.map(({ countryId }) => countryId))] } },
      select: { ...ORIGIN, isoCode: true, flag: true },
      orderBy: BY_ORDER,
    }),
  ]);
  const lists = new Map(services.map(({ id, countries: list }) => [id, list]));
  const isAllowed = ({ serviceId, countryId }) => {
    const list = lists.get(serviceId);
    return list.length === 0 || list.some(({ id }) => id === countryId);
  };
  const allowed = new Set(pairs.filter(isAllowed).map(({ countryId }) => countryId));
  return countries.filter(({ id }) => allowed.has(id));
}

async function findServiceDetails(where) {
  const prisma = await getPrisma();
  return prisma.legalizationService.findFirst({
    where,
    select: {
      ...SERVICE_CARD,
      description: true,
      heroImage: true,
      parent: {
        select: { name: true, slug: true, isActive: true, isPublished: true },
      },
      children: { where: VISIBLE_SERVICE, select: SERVICE_CARD, orderBy: BY_ORDER },
    },
  });
}

export const findVisibleServiceBySlug = (slug) => findServiceDetails({ ...VISIBLE_SERVICE, slug });

/** Whether or not customers can see it. For previews in the dashboard. */
export const findServiceById = (id) => findServiceDetails({ id });

export async function findActiveSeo(pageKey) {
  const prisma = await getPrisma();
  return prisma.legalizationSeo.findFirst({ where: { ...ACTIVE, pageKey } });
}

/** The form fields of every level that applies. Without a service, the fields of all services. */
export async function findActiveFields(serviceId, choices = {}) {
  const prisma = await getPrisma();
  return prisma.legalizationField.findMany({
    where: {
      ...ACTIVE,
      ...(serviceId && { OR: [{ serviceId, ...forPlace(choices) }, { serviceId: null }] }),
    },
    select: {
      id: true,
      serviceId: true,
      ...PLACE_KEYS,
      type: true,
      label: true,
      helpText: true,
      isRequired: true,
      optionList: {
        select: {
          options: {
            where: ACTIVE,
            select: { id: true, label: true },
            orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
          },
        },
      },
    },
    orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
  });
}

export async function findActiveChoices() {
  const prisma = await getPrisma();
  const query = { where: ACTIVE, select: ID_AND_NAME, orderBy: BY_ORDER };
  const [countries, states, cities, visaCategories, translationOptions] = await Promise.all([
    prisma.country.findMany(query),
    prisma.state.findMany({
      ...query,
      where: { ...ACTIVE, country: ACTIVE },
      select: { ...ID_AND_NAME, countryId: true },
    }),
    prisma.city.findMany({
      ...query,
      where: { ...ACTIVE, state: { ...ACTIVE, country: ACTIVE } },
      select: { ...ID_AND_NAME, stateId: true },
    }),
    prisma.legalizationVisaCategory.findMany(query),
    prisma.legalizationTranslationOption.findMany({
      where: ACTIVE,
      select: { id: true, sourceLanguage: true, targetLanguage: true, pricePerPage: true },
      orderBy: [{ sortOrder: 'asc' }, { sourceLanguage: 'asc' }],
    }),
  ]);
  return { countries, states, cities, visaCategories, translationOptions };
}
