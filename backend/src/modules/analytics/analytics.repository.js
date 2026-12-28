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
