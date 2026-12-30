import { getPrisma } from '../../config/database.js';
import { AppError } from '../../utils/AppError.js';

const ACTIVE = { isActive: true };
const BY_ORDER = [{ sortOrder: 'asc' }, { name: 'asc' }];
const ID_AND_NAME = { id: true, name: true };
const ids = { select: { id: true } };
const LIMITS = { services: ids, countries: ids, states: ids };
const FEE = { extraFee: true, extraFeePer: true, currency: true };
const LANGUAGES = {
  sourceLanguage: { select: { label: true } },
  targetLanguage: { select: { label: true } },
};
const translationName = ({ sourceLanguage, targetLanguage }) =>
  `${sourceLanguage.label} to ${targetLanguage.label}`;
/** Names a translation after its languages. */
export const toTranslation = ({ sourceLanguage, targetLanguage, ...option }) => ({
  ...option,
  name: translationName({ sourceLanguage, targetLanguage }),
});
const ACTIVE_TRANSLATION = {
  isActive: true,
  sourceLanguage: { isActive: true },
  targetLanguage: { isActive: true },
};
export const VISIBLE_SERVICE = { ...ACTIVE, isPublished: true, category: ACTIVE };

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
  return withoutConflict(
    resource,
    () => [data.serviceId],
    async (db) => {
      const item = await db[resource.model].create({ data, include: resource.include });
      return [item, [item.id]];
    },
  );
}

export async function updateItem(resource, id, data) {
  const { model, include } = resource;
  const findServiceIds = data.serviceId ? () => [data.serviceId] : serviceIdsOf(model, { id });
  return withoutConflict(resource, findServiceIds, async (db) => [
    await db[model].update({ where: { id }, data, include }),
    [id],
  ]);
}

/** How many items of other kinds are limited to this one. */
export async function countLimited({ model, limitOf }, id) {
  const prisma = await getPrisma();
  const item = await prisma[model].findUnique({
    where: { id },
    select: { _count: { select: Object.fromEntries(limitOf.map((key) => [key, true])) } },
  });
  return Object.values(item?._count ?? {}).reduce((total, count) => total + count, 0);
}

export async function reorderItems({ model }, itemIds) {
  const prisma = await getPrisma();
  await prisma.$transaction(
    itemIds.map((id, index) =>
      prisma[model].update({ where: { id }, data: { sortOrder: index + 1 }, select: { id: true } }),
    ),
  );
}

/** within: as for findValuesLike. */
export async function findLastPosition({ model }, within) {
  const prisma = await getPrisma();
  const { _max: last } = await prisma[model].aggregate({
    where: within,
    _max: { sortOrder: true },
  });
  return last.sortOrder ?? 0;
}

/** within: { column: value }, or empty when values are unique in the whole table. */
export async function findValuesLike({ model }, start, within) {
  const prisma = await getPrisma();
  const rows = await prisma[model].findMany({
    where: { ...within, value: { startsWith: start } },
    select: { value: true },
  });
  return rows.map(({ value }) => value);
}

/** Every option with those it depends on. */
export async function findOptionLinks() {
  const prisma = await getPrisma();
  return prisma.legalizationOption.findMany({
    select: { id: true, optionListId: true, dependsOn: ids },
  });
}

export async function findTranslationName(sourceId, targetId) {
  const prisma = await getPrisma();
  const languages = await prisma.legalizationOption.findMany({
    where: { id: { in: [sourceId, targetId] } },
    select: { id: true, label: true },
  });
  const labelOf = (id) => languages.find((language) => language.id === id)?.label ?? '';
  return translationName({
    sourceLanguage: { label: labelOf(sourceId) },
    targetLanguage: { label: labelOf(targetId) },
  });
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
    options,
    statuses,
    staff,
  ] = await Promise.all([
    prisma.legalizationService.findMany(tree),
    prisma.legalizationCategory.findMany(tree),
    prisma.country.findMany(byName),
    prisma.state.findMany({ ...byName, select: { ...byName.select, countryId: true } }),
    prisma.city.findMany({ ...byName, select: { ...byName.select, stateId: true } }),
    prisma.legalizationVisaCategory.findMany({
      select: { ...byName.select, ...LIMITS },
      orderBy: BY_ORDER,
    }),
    prisma.legalizationOptionList.findMany({
      select: { ...byName.select, key: true, description: true },
      orderBy: BY_ORDER,
    }),
    prisma.legalizationProcessingOption.findMany({
      select: {
        ...byName.select,
        isForAllServices: true,
        ...LIMITS,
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
      select: { id: true, isActive: true, archivedAt: true, ...LANGUAGES, ...LIMITS },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.legalizationOption.findMany({
      select: {
        id: true,
        label: true,
        isActive: true,
        archivedAt: true,
        optionList: { select: { id: true, name: true, key: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    }),
    prisma.legalizationStatus.findMany({
      select: {
        ...byName.select,
        description: true,
        stage: true,
        isForEnquiries: true,
        isForApplications: true,
      },
      orderBy: BY_ORDER,
    }),
    // Those who can work on enquiries and applications.
    prisma.user.findMany({
      where: { role: { in: ['SUPER_ADMIN', 'STAFF'] } },
      select: { id: true, email: true, isActive: true },
      orderBy: { email: 'asc' },
    }),
  ]);
  return {
    statuses,
    staff: staff.map(({ email, ...user }) => ({ ...user, name: email })),
    services,
    categories,
    countries,
    states,
    cities,
    visaCategories,
    optionLists,
    processingOptions,
    translationOptions: translationOptions.map(toTranslation),
    options,
  };
}

/** applications: how many there are of each stage. */
export async function countStatistics() {
  const prisma = await getPrisma();
  const kept = { archivedAt: null };
  const [services, countries, states, enquiries, byStatus, statuses] = await Promise.all([
    prisma.legalizationService.count({ where: kept }),
    prisma.country.count({ where: ACTIVE }),
    prisma.state.count({ where: ACTIVE }),
    prisma.legalizationEnquiry.count({ where: kept }),
    prisma.legalizationApplication.groupBy({
      by: ['statusId'],
      where: kept,
      _count: { _all: true },
    }),
    prisma.legalizationStatus.findMany({ select: { id: true, stage: true } }),
  ]);
  const stageOf = new Map(statuses.map(({ id, stage }) => [id, stage]));
  const applications = {};
  for (const { statusId, _count } of byStatus) {
    const stage = stageOf.get(statusId);
    applications[stage] = (applications[stage] ?? 0) + _count._all;
  }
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
  return prisma.legalizationProcessingOption.findMany({
    where: ACTIVE,
    include: LIMITS,
    orderBy: BY_ORDER,
  });
}

export async function findMatchingProcessingTimes(serviceId, choices) {
  const prisma = await getPrisma();
  return prisma.legalizationProcessingTime.findMany({
    where: { ...ACTIVE, serviceId, ...forPlace(choices) },
  });
}

export async function findActiveTranslationOption(id) {
  const prisma = await getPrisma();
  const option = await prisma.legalizationTranslationOption.findFirst({
    where: { ...ACTIVE_TRANSLATION, id },
    include: LANGUAGES,
  });
  return option && toTranslation(option);
}

/**
 * The chosen visa category and options that cost extra. Also inactive ones: whether a choice is
 * still allowed is checked before this.
 */
export async function findChosenExtras({ visaCategoryId, optionIds = [] }) {
  const prisma = await getPrisma();
  const costsExtra = { extraFee: { gt: 0 } };
  const [visaCategory, options] = await Promise.all([
    visaCategoryId
      ? prisma.legalizationVisaCategory.findFirst({
          where: { id: visaCategoryId, ...costsExtra },
          select: { ...ID_AND_NAME, ...FEE },
        })
      : null,
    optionIds.length > 0
      ? prisma.legalizationOption.findMany({
          where: { id: { in: optionIds }, ...costsExtra },
          select: { id: true, label: true, ...FEE },
          orderBy: [{ optionList: { sortOrder: 'asc' } }, { label: 'asc' }],
        })
      : [],
  ]);
  return [
    ...(visaCategory ? [visaCategory] : []),
    ...options.map(({ label, ...option }) => ({ ...option, name: label })),
  ];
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
const SCOPE_KEYS = { serviceId: true, categoryId: true, ...PLACE_KEYS };
const SECTION = { id: true, type: true, heading: true, body: true, items: true };
/** The entries of RESOURCES with hasScope, and what customers may know about them. */
const RECORDS = {
  faqs: {
    model: 'legalizationFaq',
    select: { id: true, question: true, answer: true, answerHtml: true },
  },
  steps: {
    model: 'legalizationProcessStep',
    select: {
      id: true,
      stepNumber: true,
      title: true,
      description: true,
      icon: true,
      image: true,
      duration: true,
    },
  },
  documents: {
    model: 'legalizationDocument',
    select: {
      id: true,
      name: true,
      description: true,
      isRequired: true,
      acceptedFormats: true,
      sampleFile: true,
    },
  },
};
const KEPT = { archivedAt: null };

export async function findMainSections() {
  const prisma = await getPrisma();
  return prisma.legalizationPageSection.findMany({
    where: { ...ACTIVE, serviceId: null },
    select: SECTION,
    orderBy: CONTENT_ORDER,
  });
}

/**
 * Questions, steps and documents of every level that applies: the service, its categories, the place
 * and everything. The service picks which level to show.
 */
export async function findRecords({ serviceId, categoryIds, choices }, { withDrafts }) {
  const prisma = await getPrisma();
  const forEveryService = {
    serviceId: null,
    OR: [{ categoryId: null }, { categoryId: { in: categoryIds } }],
  };
  const where = {
    ...(withDrafts ? KEPT : ACTIVE),
    AND: [
      forPlace(choices),
      serviceId ? { OR: [{ serviceId }, forEveryService] } : forEveryService,
    ],
  };
  const lists = await Promise.all(
    Object.values(RECORDS).map(({ model, select }) =>
      prisma[model].findMany({
        where,
        select: { ...select, ...SCOPE_KEYS },
        orderBy: CONTENT_ORDER,
      }),
    ),
  );
  return Object.fromEntries(Object.keys(RECORDS).map((kind, index) => [kind, lists[index]]));
}

export async function findCategoryParents() {
  const prisma = await getPrisma();
  return prisma.legalizationCategory.findMany({ select: { id: true, parentId: true } });
}

/** Only approved reviews. withDrafts: also those that wait for approval. */
export async function findReviews(where, { withDrafts }) {
  const prisma = await getPrisma();
  return prisma.legalizationReview.findMany({
    where: {
      ...where,
      ...(withDrafts
        ? { ...KEPT, status: { not: 'REJECTED' } }
        : { ...ACTIVE, status: 'APPROVED' }),
    },
    include: { service: NAME, country: NAME },
    orderBy: [{ sortOrder: 'asc' }, { reviewDate: 'desc' }, { id: 'asc' }],
    take: 100,
  });
}

/** Content of every level that applies to the choices. The service picks which level to show. */
export async function findServiceContent(serviceId, choices) {
  const prisma = await getPrisma();
  const where = { ...ACTIVE, serviceId, ...forPlace(choices) };
  const [heroes, sections] = await Promise.all([
    prisma.legalizationHero.findMany({ where }),
    prisma.legalizationPageSection.findMany({
      where,
      select: { ...SECTION, ...PLACE_KEYS },
      orderBy: CONTENT_ORDER,
    }),
  ]);
  return { heroes, sections };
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
      children: {
        where: VISIBLE_SERVICE,
        select: SERVICE_CARD,
        orderBy: BY_ORDER,
      },
    },
  });
}

export const findVisibleServiceBySlug = (slug) => findServiceDetails({ ...VISIBLE_SERVICE, slug });

/** Whether or not customers can see it. For previews in the dashboard. */
export const findServiceById = (id) => findServiceDetails({ id });

/** Published before, but now inactive or archived. Drafts are not mentioned to anyone. */
export async function isWithdrawnService(slug) {
  const prisma = await getPrisma();
  return (await prisma.legalizationService.count({ where: { slug, isPublished: true } })) > 0;
}

export async function isKnownPlace(kind, slug) {
  const prisma = await getPrisma();
  return (await prisma[PLACE_PAGES[kind].model].count({ where: { slug } })) > 0;
}

/** Whether every part of a combination's address exists and belongs to the one before it. */
export async function areKnownPlaces({ destination, originCountry, state, city }) {
  const prisma = await getPrisma();
  const count = (model, where) => (where.slug ? prisma[model].count({ where }) : 1);
  const counts = await Promise.all([
    count('country', { slug: destination }),
    count('country', { slug: originCountry }),
    count('state', { slug: state, country: { slug: originCountry } }),
    count('city', { slug: city, state: { slug: state } }),
  ]);
  return counts.every(Boolean);
}

/** What the sitemap is made of. */
export async function findSitemap() {
  const prisma = await getPrisma();
  const list = (kind) =>
    prisma[PLACE_PAGES[kind].model].findMany({
      where: PLACE_PAGES[kind].where,
      select: { slug: true, ...(kind === 'cities' && { state: { select: { slug: true } } }) },
      orderBy: { slug: 'asc' },
    });
  const [services, countries, states, cities, seo] = await Promise.all([
    findVisibleOffers({}),
    list('countries'),
    list('states'),
    list('cities'),
    prisma.legalizationSeo.findMany({
      where: ACTIVE,
      select: { serviceId: true, ...PLACE_KEYS, isIndexed: true },
    }),
  ]);
  return { services, countries, states, cities, seo };
}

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
      isInCalculator: true,
      optionList: {
        select: {
          isActive: true,
          options: {
            where: ACTIVE,
            select: {
              id: true,
              label: true,
              value: true,
              description: true,
              ...FEE,
              ...LIMITS,
              dependsOn: ids,
            },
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
    prisma.legalizationVisaCategory.findMany({
      ...query,
      select: { ...ID_AND_NAME, description: true, ...FEE, ...LIMITS },
    }),
    prisma.legalizationTranslationOption.findMany({
      where: ACTIVE_TRANSLATION,
      select: {
        id: true,
        description: true,
        pricePerPage: true,
        currency: true,
        ...LANGUAGES,
        ...LIMITS,
      },
      orderBy: [{ sortOrder: 'asc' }, { sourceLanguage: { label: 'asc' } }],
    }),
  ]);
  return {
    countries,
    states,
    cities,
    visaCategories,
    translationOptions: translationOptions.map(toTranslation),
  };
}
