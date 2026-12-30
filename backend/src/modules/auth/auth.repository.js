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

/**
 * Creates someone of the team, or resets the password and ends existing sessions. role: SUPER_ADMIN
 * or STAFF
 */
export async function upsertAdmin({ email, passwordHash, role = 'SUPER_ADMIN' }) {
  const prisma = await getPrisma();
  return prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, role },
    update: {
      passwordHash,
      role,
      isActive: true,
      sessionVersion: { increment: 1 },
    },
  });
}

// --- Customers, whose address was proven with a code ---

/** Creates the account, or replaces the password and ends existing sessions. */
export async function saveCustomer({ email, passwordHash }) {
  const prisma = await getPrisma();
  const emailVerifiedAt = new Date();
  return prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, role: 'CUSTOMER', emailVerifiedAt },
    update: { passwordHash, emailVerifiedAt, sessionVersion: { increment: 1 } },
  });
}

/** Does nothing when there is no account. */
export async function verifyCustomer(email) {
  const prisma = await getPrisma();
  await prisma.user.updateMany({
    where: { email, role: 'CUSTOMER', emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
}

export async function countCodes(email, since) {
  const prisma = await getPrisma();
  return prisma.emailCode.count({ where: { email, createdAt: { gt: since } } });
}

const DAY = 24 * 60 * 60 * 1000;

/** Also removes codes that ended long ago. */
export async function saveCode(data) {
  const prisma = await getPrisma();
  await prisma.emailCode.deleteMany({
    where: { createdAt: { lt: new Date(Date.now() - DAY) } },
  });
  await prisma.emailCode.create({ data });
}

/** The last code sent to the address, unless it was used or is too old. */
export async function findLastCode(email) {
  const prisma = await getPrisma();
  const code = await prisma.emailCode.findFirst({
    where: { email },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  });
  return code && !code.usedAt && code.expiresAt > new Date() ? code : null;
}

/** Resolves to false when there were too many attempts already. */
export async function countAttempt(id, most) {
  const prisma = await getPrisma();
  const { count } = await prisma.emailCode.updateMany({
    where: { id, attempts: { lt: most } },
    data: { attempts: { increment: 1 } },
  });
  return count > 0;
}

/** Resolves to false when the code was used in the meantime. */
export async function endCode(id) {
  const prisma = await getPrisma();
  const { count } = await prisma.emailCode.updateMany({
    where: { id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return count > 0;
}
