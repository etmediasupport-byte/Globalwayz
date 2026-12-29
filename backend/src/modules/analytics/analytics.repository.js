import { getPrisma } from '../../config/database.js';

export async function countActiveUsersByRole() {
  const prisma = await getPrisma();
  const rows = await prisma.user.groupBy({
    by: ['role'],
    where: { isActive: true },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map(({ role, _count }) => [role, _count._all]));
}

/** Work waiting in Apostille Management. */
export async function countWaitingLegalization() {
  const prisma = await getPrisma();
  try {
    const [enquiries, applications] = await Promise.all([
      prisma.legalizationEnquiry.count({ where: { archivedAt: null, status: 'NEW' } }),
      prisma.legalizationApplication.count({ where: { archivedAt: null, status: 'PENDING' } }),
    ]);
    return { enquiries, applications };
  } catch (error) {
    // The tables are missing until the migration has run. The dashboard must still open.
    if (error.code !== 'P2021') throw error;
    return { enquiries: 0, applications: 0 };
  }
}
