import { getPrisma } from '../../config/database.js';
import { VISIBLE_SERVICE } from '../legalization/legalization.repository.js';

const BY_ORDER = [{ sortOrder: 'asc' }, { name: 'asc' }];
const IN_MENU = { isActive: true, showInNav: true };
const NAMED = { id: true, name: true, navLabel: true };
const PLACE = { ...NAMED, slug: true };
const ROW_ID = { id: 1 };

const MODELS = {
  services: 'legalizationService',
  categories: 'legalizationCategory',
  countries: 'country',
  states: 'state',
};

export async function findMenu() {
  const prisma = await getPrisma();
  return prisma.siteNavigation.findUnique({ where: ROW_ID });
}

/** Resolves to false when someone else saved since that version. */
export async function saveMenu(items, version) {
  const prisma = await getPrisma();
  if (version === 0) {
    try {
      await prisma.siteNavigation.create({ data: { ...ROW_ID, items } });
      return true;
    } catch (error) {
      if (error.code === 'P2002') return false;
      throw error;
    }
  }
  const { count } = await prisma.siteNavigation.updateMany({
    where: { ...ROW_ID, version },
    data: { items, version: { increment: 1 } },
  });
  return count === 1;
}

/** Everything that may appear in a menu: published, active and not hidden from the menus. */
export async function findMenuRecords() {
  const prisma = await getPrisma();
  const [services, categories, countries, states] = await Promise.all([
    prisma.legalizationService.findMany({
      where: { ...VISIBLE_SERVICE, showInNav: true },
      select: {
        ...PLACE,
        categoryId: true,
        parentId: true,
        type: true,
        icon: true,
        summary: true,
        thumbnail: true,
        isFeatured: true,
      },
      orderBy: BY_ORDER,
    }),
    prisma.legalizationCategory.findMany({
      where: IN_MENU,
      select: { ...NAMED, parentId: true, icon: true, description: true },
      orderBy: BY_ORDER,
    }),
    prisma.country.findMany({
      where: IN_MENU,
      select: { ...PLACE, isoCode: true, flag: true },
      orderBy: BY_ORDER,
    }),
    prisma.state.findMany({
      where: { ...IN_MENU, country: { isActive: true } },
      select: { ...PLACE, country: { select: { id: true, name: true } } },
      orderBy: BY_ORDER,
    }),
  ]);
  return { services, categories, countries, states };
}

/** All records for the dashboard, also those that are not on the website. */
export async function findRecords() {
  const prisma = await getPrisma();
  const list = (kind, extra) =>
    prisma[MODELS[kind]].findMany({
      where: { archivedAt: null },
      select: { ...NAMED, showInNav: true, isActive: true, ...extra },
      orderBy: BY_ORDER,
    });
  const [services, categories, countries, states] = await Promise.all([
    list('services', { categoryId: true, parentId: true, isPublished: true }),
    list('categories', { parentId: true }),
    list('countries'),
    list('states', { countryId: true }),
  ]);
  return { services, categories, countries, states };
}

export async function updateRecord(kind, id, data) {
  const prisma = await getPrisma();
  await prisma[MODELS[kind]].update({ where: { id }, data, select: { id: true } });
}

export async function reorderRecords(kind, ids) {
  const prisma = await getPrisma();
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma[MODELS[kind]].update({
        where: { id },
        data: { sortOrder: index + 1 },
        select: { id: true },
      }),
    ),
  );
}
