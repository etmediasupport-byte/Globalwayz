import { env } from './env.js';

let clientPromise;

async function createClient() {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set in backend/.env');
  }

  // Loaded on demand, so the API can start before `npm run db:generate` has been run.
  const [{ PrismaClient }, { PrismaMariaDb }] = await Promise.all([
    import('@prisma/client'),
    import('@prisma/adapter-mariadb'),
  ]);

  const url = new URL(env.DATABASE_URL);
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: env.DATABASE_POOL_SIZE,
    // MySQL 8+ password auth needs this without TLS; only safe over loopback.
    allowPublicKeyRetrieval: isLocal,
  });

  return new PrismaClient({ adapter });
}

/** Shared Prisma client. Nothing connects until the first query. */
export function getPrisma() {
  clientPromise ??= createClient().catch((error) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

export async function disconnectDatabase() {
  if (!clientPromise) return;
  const client = await clientPromise;
  clientPromise = undefined;
  await client.$disconnect();
}
