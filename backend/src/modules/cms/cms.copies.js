import { randomUUID } from 'node:crypto';
import * as repository from './cms.repository.js';
import { toTarget } from './cms.target.js';

/**
 * The page of one combination, ready to be saved for another: published when the first one is.
 * Empty when there is nothing to copy, or when the other combination already has a page.
 */
export async function copiesOfPage(from, to) {
  const target = toTarget({ ...to, kind: 'SERVICE' });
  const [source, existing] = await Promise.all([
    repository.findPage({ targetKey: toTarget({ ...from, kind: 'SERVICE' }).targetKey }),
    repository.findPage({ targetKey: target.targetKey }),
  ]);
  if (!source || existing) return [];
  const { draftDocument, version, publishedDocument, publishedVersion, publishedAt } = source;
  return [
    {
      ...target,
      id: randomUUID(),
      draftDocument,
      version,
      // Prisma does not take null for a JSON column. Leaving it out does the same.
      publishedDocument: publishedDocument ?? undefined,
      publishedVersion,
      publishedAt,
    },
  ];
}
