import { randomUUID } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
import { copiesOfPage } from '../cms/cms.copies.js';
import { completeOrigin, placeKey } from './legalization.places.js';
import * as repository from './legalization.repository.js';
import { mappingKey, RESOURCES } from './legalization.resources.js';
import { notFound, toData } from './legalization.service.js';

const MAX_COMBINATIONS = 5000;
const CONTENT = Object.entries(RESOURCES).filter(([, { hasContent }]) => hasContent);

const placeOf = ({ serviceId, countryId, originCountryId, stateId }) => ({
  serviceId,
  countryId,
  originCountryId,
  stateId,
});

// --- Bulk mapping ---

/**
 * The chosen issuing places. Only the most specific ones count: India with Kerala means Kerala,
 * and Kerala with Kochi means Kochi. India alone means anywhere in India.
 */
async function findOrigins({ originCountryIds, stateIds, cityIds }) {
  const cities = await Promise.all(cityIds.map((cityId) => completeOrigin({ cityId })));
  const statesOfCities = new Set(cities.map(({ stateId }) => stateId));
  const states = await Promise.all(
    stateIds
      .filter((stateId) => !statesOfCities.has(stateId))
      .map((stateId) => completeOrigin({ stateId })),
  );
  const narrowed = new Set([...cities, ...states].map(({ originCountryId }) => originCountryId));
  const countries = originCountryIds
    .filter((originCountryId) => !narrowed.has(originCountryId))
    .map((originCountryId) => ({ originCountryId }));
  const origins = [...cities, ...states, ...countries];
  return origins.length > 0 ? origins : [{}];
}

/** Adds every combination of the chosen items that does not exist yet. */
export async function createMappings({ isPublished, ...chosen }) {
  const origins = await findOrigins(chosen);
  const unique = (ids) => [...new Set(ids)];
  const services = unique(chosen.serviceIds);
  const countries = unique(chosen.countryIds);
  const visaCategories =
    chosen.visaCategoryIds.length > 0 ? unique(chosen.visaCategoryIds) : [null];

  const total = services.length * countries.length * origins.length * visaCategories.length;
  if (total > MAX_COMBINATIONS) {
    throw new AppError(
      422,
      'TOO_MANY',
      `This makes ${total} combinations. Choose fewer items, so that there are at most ${MAX_COMBINATIONS}.`,
    );
  }

  const rows = services.flatMap((serviceId) =>
    countries.flatMap((countryId) =>
      origins.flatMap((origin) =>
        visaCategories.map((visaCategoryId) => {
          const row = { serviceId, countryId, ...origin, visaCategoryId, isPublished };
          return { ...row, scopeKey: mappingKey(row) };
        }),
      ),
    ),
  );
  const created = await repository.createRows([{ resource: RESOURCES.mappings, rows }], {
    skipDuplicates: true,
  });
  return { created, existing: rows.length - created };
}

// --- Content ---

/** For each kind of content, how many active items every level has that applies to the place. */
export async function getContentLevels(query) {
  const { serviceId, ...place } = await completeOrigin(query);
  const levels = await Promise.all(
    CONTENT.map(([, resource]) => repository.countByPlace(resource, serviceId, place)),
  );
  return Object.fromEntries(CONTENT.map(([name], index) => [name, levels[index]]));
}

/** Copies of all items of one level, moved to another. Empty when that level already has any. */
async function copiesFor(resource, from, to) {
  // Archived items count too, because they keep their place in the unique indexes.
  if ((await repository.countItems(resource, { ...resource.where, ...to })) > 0) return [];
  const rows = await repository.findRows(resource, {
    ...resource.where,
    ...from,
    archivedAt: null,
  });
  return Promise.all(
    // The database fills in what is undefined.
    rows.map((row) =>
      toData(
        resource,
        { ...row, ...to, id: undefined, createdAt: undefined, updatedAt: undefined },
        true,
      ),
    ),
  );
}

const isSamePlace = (a, b) => a.serviceId === b.serviceId && placeKey(a) === placeKey(b);

export async function copyContent(resource, source, target) {
  if (!resource.hasContent) throw notFound();
  const from = placeOf(await completeOrigin(source));
  const to = placeOf(await completeOrigin(target));
  const rows = isSamePlace(from, to) ? [] : await copiesFor(resource, from, to);
  if (rows.length === 0) {
    throw new AppError(
      409,
      'NOTHING_TO_COPY',
      'There is nothing to copy, or this level already has its own items, possibly in the archive',
    );
  }
  return repository.createRows([{ resource, rows }]);
}

/** Copies single items to other services or places, as drafts. Resolves to how many were added. */
export async function copyItems(resource, { ids, serviceIds, categoryId, ...place }) {
  if (!resource.hasScope) throw notFound();
  const { countryId, originCountryId, stateId } = await completeOrigin(place);
  const rows = await repository.findRows(resource, { id: { in: ids }, archivedAt: null });
  const targets =
    serviceIds.length > 0
      ? [...new Set(serviceIds)].map((serviceId) => ({ serviceId, categoryId: null }))
      : [{ serviceId: null, categoryId }];
  if (rows.length * targets.length > MAX_COMBINATIONS) {
    throw new AppError(422, 'TOO_MANY', 'Choose fewer services');
  }
  const copies = await Promise.all(
    targets.flatMap((target) =>
      rows.map((row) =>
        toData(
          resource,
          {
            ...row,
            ...target,
            countryId,
            originCountryId,
            stateId,
            isActive: false,
            id: undefined,
            createdAt: undefined,
            updatedAt: undefined,
          },
          true,
        ),
      ),
    ),
  );
  return repository.createRows([{ resource, rows: copies }]);
}

/** Adds a combination like another one, with a copy of the content made for exactly that one. */
export async function duplicateMapping(id, input) {
  const source = await repository.findItem(RESOURCES.mappings, id);
  if (!source) throw notFound();
  const mapping = { ...(await toData(RESOURCES.mappings, input, true)), id: randomUUID() };
  const from = placeOf(source);
  const to = placeOf(mapping);
  const copies = isSamePlace(from, to)
    ? []
    : await Promise.all(
        CONTENT.map(async ([, resource]) => ({
          resource,
          rows: await copiesFor(resource, from, to),
        })),
      );
  copies.push({ resource: { model: 'cmsPage' }, rows: await copiesOfPage(source, mapping) });
  await repository.createRows([{ resource: RESOURCES.mappings, rows: [mapping] }, ...copies]);
  return mapping.id;
}
