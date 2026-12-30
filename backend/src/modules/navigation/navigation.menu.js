import { LIST_TYPES } from './navigation.validation.js';

/** A link with children is one entry with others nested under it. These are headings of a list. */
const GROUP_TYPES = ['GROUP', 'CATEGORY', ...LIST_TYPES];

const TYPE_NAMES = {
  APOSTILLE: 'Apostille',
  ATTESTATION: 'Attestation',
  LEGALIZATION: 'Legalization',
};
const MAX_FEATURED = 4;

const labelOf = ({ navLabel, name }) => navLabel || name;
const byId = (records) => new Map(records.map((record) => [record.id, record]));

/** Without the categories that are inside a hidden one. */
function withoutHiddenParents(categories) {
  const all = byId(categories);
  const isShown = ({ parentId }) =>
    parentId === null || (all.has(parentId) && isShown(all.get(parentId)));
  return categories.filter(isShown);
}

/** What each record looks like in a menu. Addresses come from the database, so they never go stale. */
function linksFor({ services, categories: allCategories, countries, states }) {
  const categories = withoutHiddenParents(allCategories);
  const servicesById = byId(services);

  const service = (record) => ({
    id: record.id,
    label: labelOf(record),
    icon: record.icon,
    to: `/legalization/${record.slug}`,
    children: services.filter(({ parentId }) => parentId === record.id).map(service),
  });
  // A nested service whose parent is not in the menu moves up.
  const topServices = services.filter(({ parentId }) => !servicesById.has(parentId));

  const category = (record) => ({
    id: record.id,
    label: labelOf(record),
    icon: record.icon,
    description: record.description,
    isGroup: true,
    children: [
      ...topServices.filter(({ categoryId }) => categoryId === record.id).map(service),
      ...categoriesIn(record.id),
    ],
  });
  const categoriesIn = (parentId) =>
    categories
      .filter((record) => record.parentId === parentId)
      .map(category)
      .filter(({ children }) => children.length > 0);

  const country = (record) => ({
    id: record.id,
    label: labelOf(record),
    flag: { flag: record.flag, isoCode: record.isoCode },
    to: `/destinations/${record.slug}`,
    children: [],
  });
  const state = (record) => ({
    id: record.id,
    label: labelOf(record),
    to: `/issued-in/${record.slug}`,
    children: [],
  });

  const issuingCountries = [...byId(states.map((record) => record.country)).values()];
  const LISTS = {
    SERVICE_TYPES: () =>
      Object.entries(TYPE_NAMES)
        .map(([type, label]) => ({
          id: type,
          label,
          isGroup: true,
          children: topServices.filter((record) => record.type === type).map(service),
        }))
        .filter(({ children }) => children.length > 0),
    ALL_CATEGORIES: () => categoriesIn(null),
    ALL_COUNTRIES: () => countries.map(country),
    ALL_STATES: () =>
      issuingCountries.length < 2
        ? states.map(state)
        : issuingCountries.map(({ id, name }) => ({
            id,
            label: name,
            isGroup: true,
            children: states.filter((record) => record.country.id === id).map(state),
          })),
  };
  const find = (records, draw) => (id) => {
    const record = records.find((item) => item.id === id);
    return record && draw(record);
  };
  return {
    listOf: (type) => LISTS[type](),
    RECORDS: {
      SERVICE: find(services, service),
      CATEGORY: find(categories, category),
      COUNTRY: find(countries, country),
      STATE: find(states, state),
    },
    featured: services
      .filter(({ isFeatured }) => isFeatured)
      .slice(0, MAX_FEATURED)
      .map((record) => ({
        ...service(record),
        children: [],
        summary: record.summary,
        image: record.thumbnail,
      })),
  };
}

/**
 * Turns the menu of the admin into the one visitors get: automatic lists are filled in, and
 * whatever is hidden, unpublished or empty is left out.
 * Resolves to { items, hiddenIds }: the visible items of the admin that have nothing to show.
 */
export function buildMenu(savedItems, records) {
  const { listOf, RECORDS, featured } = linksFor(records);
  const hiddenIds = [];

  const build = (item) => {
    const record = RECORDS[item.type]?.(item.recordId);
    const isList = LIST_TYPES.includes(item.type);
    const own = buildAll(item.children);
    const children = [...(record?.children ?? []), ...(isList ? listOf(item.type) : []), ...own];
    const isEmpty = RECORDS[item.type]
      ? !record || (item.type === 'CATEGORY' && children.length === 0)
      : item.type !== 'LINK' && children.length === 0;
    if (isEmpty) {
      hiddenIds.push(item.id);
      return null;
    }
    return {
      id: item.id,
      label: item.label || record?.label,
      description: item.description || record?.description,
      icon: item.icon ?? record?.icon,
      flag: record?.flag,
      to: record?.to ?? (item.url || undefined),
      isNewTab: item.isNewTab,
      isGroup: GROUP_TYPES.includes(item.type),
      children,
      featured: item.showsFeatured && children.length > 0 ? featured : [],
      placement: item.placement,
      isInFooter: item.isInFooter,
    };
  };
  const buildAll = (items) =>
    items
      .filter(({ isVisible }) => isVisible)
      .map(build)
      .filter(Boolean);

  return { items: buildAll(savedItems), hiddenIds };
}
