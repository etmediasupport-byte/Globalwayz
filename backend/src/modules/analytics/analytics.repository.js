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
  const isNew = { stage: 'NEW' };
  try {
    const [enquiries, applications] = await Promise.all([
      prisma.legalizationEnquiry.count({ where: { archivedAt: null, application: { is: null }, status: isNew } }),
      prisma.legalizationApplication.count({ where: { archivedAt: null, status: isNew } }),
    ]);
    return { enquiries, applications };
  } catch (error) {
    // The tables or columns are missing until the migration has run. The dashboard must still open.
    if (!['P2021', 'P2022'].includes(error.code)) throw error;
    return { enquiries: 0, applications: 0 };
  }
}
