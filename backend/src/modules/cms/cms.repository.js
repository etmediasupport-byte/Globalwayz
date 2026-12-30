import { randomUUID } from 'node:crypto';
import { getPrisma } from '../../config/database.js';

const place = { select: { id: true, name: true, slug: true } };
const TARGET = {
  id: true,
  kind: true,
  service: place,
  country: place,
  originCountry: place,
  state: place,
  city: place,
};
const STATE = {
  ...TARGET,
  serviceId: true,
  countryId: true,
  originCountryId: true,
  stateId: true,
  cityId: true,
  version: true,
  publishedVersion: true,
  publishedAt: true,
  updatedAt: true,
};
const MODELS = {
  service: 'legalizationService',
  country: 'country',
  originCountry: 'country',
  state: 'state',
  city: 'city',
};

/** ids: { service, country, originCountry, state, city }. Something that does not exist is null. */
export async function findTargetNames(ids) {
  const prisma = await getPrisma();
  const entries = await Promise.all(
    Object.entries(MODELS)
      .filter(([key]) => ids[key])
      .map(async ([key, model]) => [
        key,
        await prisma[model].findUnique({
          where: { id: ids[key] },
          // The page address of a city contains its state.
          select: key === 'city' ? { ...place.select, state: place } : place.select,
        }),
      ]),
  );
  return Object.fromEntries(entries);
}

export async function findPage(where) {
  const prisma = await getPrisma();
  return prisma.cmsPage.findUnique({ where });
}

export async function findPageWithNames(id) {
  const prisma = await getPrisma();
  return prisma.cmsPage.findUnique({
    where: { id },
    select: { ...STATE, draftDocument: true },
  });
}

export async function listPages({ where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    prisma.cmsPage.findMany({
      where,
      select: STATE,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip,
      take,
    }),
    prisma.cmsPage.count({ where }),
  ]);
  return { items, total };
}

/**
 * Saves the next version together with its revisions. Resolves to null when another version was
 * saved in the meantime. version is the one the changes were made to, or 0 for a new page.
 */
export async function savePage({ id, target, version, data, revisions }) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (transaction) => {
    const pageId = id ?? randomUUID();
    if (id) {
      const { count } = await transaction.cmsPage.updateMany({
        where: { id, version },
        data: { ...data, version: version + 1 },
      });
      if (count === 0) return null;
    } else {
      await transaction.cmsPage.create({ data: { ...target, ...data, id: pageId, version: 1 } });
    }
    if (revisions.length > 0) {
      await transaction.cmsPageRevision.createMany({
        data: revisions.map((revision) => ({ ...revision, pageId })),
      });
    }
    return transaction.cmsPage.findUnique({ where: { id: pageId } });
  });
}

export async function unpublishPage(targetKey) {
  const prisma = await getPrisma();
  // Loaded on demand, for the same reason as in config/database.js.
  const { Prisma } = await import('@prisma/client');
  return prisma.cmsPage.update({
    where: { targetKey },
    data: { publishedDocument: Prisma.DbNull, publishedVersion: null, publishedAt: null },
  });
}

// --- Revisions ---

const NEWEST_FIRST = [{ createdAt: 'desc' }, { version: 'desc' }, { id: 'asc' }];

export async function findLatestRevision(pageId) {
  const prisma = await getPrisma();
  return prisma.cmsPageRevision.findFirst({
    where: { pageId },
    select: { document: true, createdAt: true },
    orderBy: NEWEST_FIRST,
  });
}

export async function findRevisions(pageId, take) {
  const prisma = await getPrisma();
  return prisma.cmsPageRevision.findMany({
    where: { pageId },
    select: {
      id: true,
      event: true,
      version: true,
      createdAt: true,
      user: { select: { email: true } },
    },
    orderBy: NEWEST_FIRST,
    take,
  });
}

export async function findRevision(pageId, id) {
  const prisma = await getPrisma();
  return prisma.cmsPageRevision.findFirst({
    where: { id, pageId },
    select: { id: true, event: true, createdAt: true, document: true },
  });
}

/** Removes the oldest revisions. Versions that were published are always kept. */
export async function pruneRevisions(pageId, keep) {
  const prisma = await getPrisma();
  const old = await prisma.cmsPageRevision.findMany({
    where: { pageId, event: { not: 'PUBLISHED' } },
    select: { id: true },
    orderBy: NEWEST_FIRST,
    skip: keep,
    take: 100,
  });
  if (old.length === 0) return;
  await prisma.cmsPageRevision.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } });
}

// --- Published pages ---

/** Published pages without their sections. */
export async function findPublished(where) {
  const prisma = await getPrisma();
  return prisma.cmsPage.findMany({
    where: { AND: [where, { publishedVersion: { not: null } }] },
    select: STATE,
  });
}

async function findPublishedContent(where) {
  const prisma = await getPrisma();
  const page = await prisma.cmsPage.findUnique({ where, select: { publishedDocument: true } });
  return page?.publishedDocument ?? null;
}
export const findPublishedDocument = (id) => findPublishedContent({ id });
/** The key of a standard page is just its kind. */
export const findPublishedTemplate = (kind) => findPublishedContent({ targetKey: kind });

/** Something to show a standard page with: { serviceId, countryId }, best one that is public. */
export async function findExamples() {
  const prisma = await getPrisma();
  const orderBy = [{ isActive: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }];
  const query = { where: { archivedAt: null }, select: { id: true } };
  const [service, country] = await Promise.all([
    prisma.legalizationService.findFirst({ ...query, orderBy: [{ isPublished: 'desc' }, ...orderBy] }),
    prisma.country.findFirst({ ...query, orderBy }),
  ]);
  return { serviceId: service?.id, countryId: country?.id };
}
