import { AppError } from '../../utils/AppError.js';
import { slugify } from '../../utils/slugify.js';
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

export async function listItems(resource, { q, parentId, status, type, page }) {
  const { searchField, parentField, parentWhere, hasPublish } = resource;
  const statusFilters = { ...STATUS_FILTERS, ...(hasPublish && PUBLISH_FILTERS) };
  const where = {
    ...(statusFilters[status] ?? { archivedAt: null }),
    ...(type && hasPublish && { type }),
    ...(parentId && parentWhere?.(parentId)),
    ...(q && searchField && { [searchField]: { contains: q } }),
    ...(parentId && parentField && { [parentField]: parentId }),
  };
  const result = await repository.listItems(resource, {
    where,
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return toPage(result, page);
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
  const base = slugify(name).slice(0, 110) || 'service';
  const taken = new Set(await repository.findSlugsLike(resource, base));
  if (!taken.has(base)) return base;
  let number = 2;
  while (taken.has(`${base}-${number}`)) number += 1;
  return `${base}-${number}`;
}

const toData = (resource, input, isNew) => resource.toData?.(input, { isNew }) ?? input;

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
  const data = toData(resource, input, true);
  if (resource.hasSlug) data.slug ??= await uniqueSlug(resource, input.name);
  return repository.createItem(resource, data);
}

export async function updateItem(resource, id, input) {
  const current = await findEditable(resource, id, input);
  await assertValidParent(resource, id, input.parentId);
  const data = toData(resource, input, false);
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
  return items[0];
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

export const getFormFields = async (serviceId) =>
  (await repository.findActiveFields(serviceId)).map(toFormField);

// --- Public ---

export async function getOverview() {
  const [services, categories, content, seo] = await Promise.all([
    repository.findVisibleServices(),
    repository.findActiveCategories(),
    repository.findActiveContent(null),
    repository.findActiveSeo(MAIN_PAGE_KEY),
  ]);
  return { services, categories, ...content, meta: toMeta(seo) };
}

const toMeta = (seo) =>
  seo && { title: seo.title, description: seo.description, isIndexed: seo.isIndexed };

export async function findPublicService(slug) {
  const service = await repository.findVisibleServiceBySlug(slug);
  if (!service) throw notFound();
  return service;
}

const serviceMeta = (seo, { name, summary }) =>
  toMeta(seo) ?? { title: `${name} | Globalwayz`, description: summary, isIndexed: true };

export async function getServicePage(slug) {
  const service = await findPublicService(slug);
  const [content, fields, choices, availability, seo] = await Promise.all([
    repository.findActiveContent(service.id),
    getFormFields(service.id),
    repository.findActiveChoices(),
    repository.findAvailability(service.id),
    repository.findActiveSeo(service.id),
  ]);
  const { countryIds, stateIds, cityIds } = availability;
  const allowed = (items, ids) =>
    ids.length === 0 ? items : items.filter(({ id }) => ids.includes(id));
  const { parent } = service;
  return {
    ...service,
    parent:
      parent?.isActive && parent.isPublished ? { name: parent.name, slug: parent.slug } : null,
    ...content,
    ...choices,
    countries: allowed(choices.countries, countryIds),
    states: allowed(choices.states, stateIds),
    cities: allowed(choices.cities, cityIds),
    translationOptions: choices.translationOptions.map((option) => ({
      id: option.id,
      name: translationName(option),
      pricePerPage: option.pricePerPage,
    })),
    fields,
    meta: serviceMeta(seo, service),
  };
}

export async function getQuote(slug, choices) {
  const { id } = await findPublicService(slug);
  return calculateQuote(id, choices);
}

/** The title and description of a page address, or null to keep the website's defaults. */
export async function getPageMeta(pagePath) {
  const match = /^\/legalization(?:\/([a-z0-9-]+))?\/?$/.exec(pagePath);
  if (!match) return null;
  if (!match[1]) return toMeta(await repository.findActiveSeo(MAIN_PAGE_KEY));

  const service = await repository.findVisibleServiceBySlug(match[1]);
  return service && serviceMeta(await repository.findActiveSeo(service.id), service);
}
