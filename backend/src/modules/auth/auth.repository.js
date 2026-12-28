import { getPrisma } from '../../config/database.js';

export async function findUserByEmail(email) {
  const prisma = await getPrisma();
  return prisma.user.findUnique({ where: { email } });
}

export async function findUserById(id) {
  const prisma = await getPrisma();
  return prisma.user.findUnique({ where: { id } });
}

export async function recordLogin(id) {
  const prisma = await getPrisma();
  await prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
}

/** Creates the admin, or resets the password and ends existing sessions. */
export async function upsertAdmin({ email, passwordHash }) {
  const prisma = await getPrisma();
  return prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, role: 'SUPER_ADMIN' },
    update: {
      passwordHash,
      role: 'SUPER_ADMIN',
      isActive: true,
      sessionVersion: { increment: 1 },
    },
  });
}
