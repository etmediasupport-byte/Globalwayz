import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { promisify } from 'node:util';
import { getPrisma } from './database.js';

const BACKEND_ROOT = path.resolve(import.meta.dirname, '../..');

async function findPending() {
  const entries = await readdir(path.join(BACKEND_ROOT, 'prisma/migrations'), {
    withFileTypes: true,
  });
  const prisma = await getPrisma();
  const applied = await prisma.$queryRaw`
    SELECT migration_name AS name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
  const names = new Set(applied.map(({ name }) => name));
  return entries.filter((entry) => entry.isDirectory() && !names.has(entry.name));
}

/**
 * Hostinger's managed Node.js app has no release step, so new migrations are applied when the
 * server starts. A failure is logged and does not stop the parts of the site that still work.
 */
export async function applyPendingMigrations() {
  try {
    const pending = await findPending();
    if (pending.length === 0) return;

    console.log(`Applying ${pending.length} database migration(s)`);
    const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
    await promisify(execFile)(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: BACKEND_ROOT,
    });
    console.log('Database migrations applied');
  } catch (error) {
    console.error(`Database migrations were not applied: ${error.stderr || error.message}`);
  }
}
