import { getPrisma } from '../../config/database.js';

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

export async function createItem({ model, include }, data) {
  const prisma = await getPrisma();
  return prisma[model].create({ data, include });
}

export async function updateItem({ model, include }, id, data) {
  const prisma = await getPrisma();
  return prisma[model].update({ where: { id }, data, include });
}

export async function deleteItem({ model }, id) {
  const prisma = await getPrisma();
  await prisma[model].delete({ where: { id } });
}

export async function updateItems({ model }, where, data) {
  const prisma = await getPrisma();
  const { count } = await prisma[model].updateMany({ where, data });
  return count;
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
    processingTimes,
    translationOptions,
  ] = await Promise.all([
    prisma.legalizationService.findMany(tree),
    prisma.legalizationCategory.findMany(tree),
    prisma.country.findMany(byName),
    prisma.state.findMany(byName),
    prisma.city.findMany({ ...byName, select: { ...byName.select, stateId: true } }),
    prisma.legalizationVisaCategory.findMany(byName),
    prisma.legalizationOptionList.findMany(byName),
    prisma.legalizationProcessingTime.findMany({
      ...byName,
      select: { ...byName.select, serviceId: true, countryId: true },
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
    processingTimes,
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

// --- Prices and availability ---

export async function findAvailability(serviceId) {
  const prisma = await getPrisma();
  const ids = { select: { id: true } };
  const service = await prisma.legalizationService.findUnique({
    where: { id: serviceId },
    select: { countries: ids, states: ids, cities: ids },
  });
  const toIds = (items = []) => items.map(({ id }) => id);
  return {
    countryIds: toIds(service?.countries),
    stateIds: toIds(service?.states),
    cityIds: toIds(service?.cities),
  };
}

export async function findActiveMappings(serviceId) {
  const prisma = await getPrisma();
  return prisma.legalizationServiceMapping.findMany({ where: { ...ACTIVE, serviceId } });
}

/** Prices that apply to the choices: each part must match, or be empty ("any"). */
export async function findMatchingPrices(serviceId, { countryId, stateId }) {
  const prisma = await getPrisma();
  const matches = (field, value) => ({
    OR: [{ [field]: null }, ...(value ? [{ [field]: value }] : [])],
  });
  return prisma.legalizationPrice.findMany({
    where: {
      ...ACTIVE,
      serviceId,
      AND: [
        matches('countryId', countryId),
        matches('stateId', stateId),
      ],
    },
  });
}

export async function findMatchingProcessingTimes(serviceId, countryId) {
  const prisma = await getPrisma();
  return prisma.legalizationProcessingTime.findMany({
    where: {
      ...ACTIVE,
      serviceId,
      OR: [{ countryId: null }, ...(countryId ? [{ countryId }] : [])],
    },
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

/** Pass null for the main legalization page. */
export async function findActiveContent(serviceId) {
  const prisma = await getPrisma();
  const where = { ...ACTIVE, serviceId };
  const orderBy = [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }];
  const [sections, faqs, reviews] = await Promise.all([
    prisma.legalizationPageSection.findMany({
      where,
      select: { id: true, type: true, heading: true, body: true, items: true },
      orderBy,
    }),
    prisma.legalizationFaq.findMany({
      where,
      select: { id: true, question: true, answer: true },
      orderBy,
    }),
    prisma.legalizationReview.findMany({
      where,
      select: { id: true, customerName: true, rating: true, text: true },
      orderBy,
    }),
  ]);
  return { sections, faqs, reviews };
}

export async function findVisibleServiceBySlug(slug) {
  const prisma = await getPrisma();
  return prisma.legalizationService.findFirst({
    where: { ...VISIBLE_SERVICE, slug },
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

export async function findActiveSeo(pageKey) {
  const prisma = await getPrisma();
  return prisma.legalizationSeo.findFirst({ where: { ...ACTIVE, pageKey } });
}

/** Pass undefined for the fields of every service. */
export async function findActiveFields(serviceId) {
  const prisma = await getPrisma();
  return prisma.legalizationField.findMany({
    where: { ...ACTIVE, ...(serviceId && { OR: [{ serviceId }, { serviceId: null }] }) },
    select: {
      id: true,
      serviceId: true,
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
    prisma.state.findMany({ ...query, where: { ...ACTIVE, country: ACTIVE } }),
    prisma.city.findMany({
      ...query,
      where: { ...ACTIVE, state: ACTIVE },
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
