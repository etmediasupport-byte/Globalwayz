import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../../utils/AppError.js';
import {
  getPageMeta,
  notFound,
  PAGE_SIZE,
  previewPlacePage,
  previewServicePage,
  toPage,
} from '../legalization/legalization.service.js';
import {
  findClosestPage,
  findTemplate,
  getPublishedSections,
  toShownSections,
} from './cms.published.js';
import * as repository from './cms.repository.js';
import {
  assertPublishable,
  cleanPage,
  completePage,
  STANDARD_PAGE,
  startingPage,
} from './cms.sections.js';
import { isTemplate, resolveTarget, titleOf } from './cms.target.js';

/** While someone is typing, a version is added to the history this often. */
const HISTORY_INTERVAL_MS = 10 * 60 * 1000;
const REVISIONS_KEPT = 100;

const conflict = () =>
  new AppError(409, 'CONFLICT', 'This page was changed in another window or by someone else');

/** What the editor needs to know about a saved page. */
const toState = ({ id, version, publishedVersion, publishedAt, updatedAt }) => ({
  id,
  version,
  isPublished: publishedVersion !== null,
  hasUnpublishedChanges: publishedVersion !== null && publishedVersion !== version,
  publishedAt,
  updatedAt,
});

const toListItem = (page) => {
  const { kind, serviceId, countryId, originCountryId, stateId, cityId } = page;
  return {
    ...toState(page),
    kind,
    title: titleOf(page),
    target: { kind, serviceId, countryId, originCountryId, stateId, cityId },
  };
};

/** A page with everything around it: where it is shown, and what is shown without it. */
export async function getPage(input) {
  const { target, title, path, stateId } = await resolveTarget(input);
  const page = await repository.findPage({ targetKey: target.targetKey });
  const [inherited, meta, template] = await Promise.all([
    findClosestPage({ ...target, stateId }, { exceptId: page?.id }),
    path && getPageMeta(path),
    isTemplate(target) ? null : findTemplate(target.kind),
  ]);
  return {
    title,
    path,
    // Whether customers can open the address at all, for example because the service is published.
    isReachable: Boolean(meta),
    page: page && { ...toState(page), document: completePage(page.draftDocument) },
    // Where a new page starts.
    standard: template ? startingPage(template) : STANDARD_PAGE,
    inherited: inherited ? toListItem(inherited) : null,
  };
}

/** A standard page belongs to no address, so it is shown with an example. */
async function previewTemplate(kind, sections) {
  const { serviceId, countryId } = await repository.findExamples();
  if (kind === 'SERVICE_TEMPLATE' && serviceId) {
    return { service: await previewServicePage({ serviceId }, sections) };
  }
  if (kind === 'PLACE_TEMPLATE' && countryId) {
    return { place: await previewPlacePage('COUNTRY', { country: { id: countryId } }, sections) };
  }
  throw new AppError(409, 'NO_EXAMPLE', 'Add a service or country first, to preview this page with it');
}

/**
 * The page as customers will see it, from the draft or an earlier version, even while the service
 * or place itself is not open to them. Before anything is saved it is what they see now.
 */
export async function previewPage({ revisionId, ...input }) {
  const { target, names, stateId } = await resolveTarget(input);
  const isStandard = isTemplate(target);
  const page = await repository.findPage({ targetKey: target.targetKey });
  let document = page?.draftDocument;
  if (revisionId) {
    const revision = page && (await repository.findRevision(page.id, revisionId));
    if (!revision) throw notFound();
    ({ document } = revision);
  }
  const sections = document
    ? await toShownSections(document, target.kind)
    : await getPublishedSections({ ...target, stateId });
  if (isStandard) return previewTemplate(target.kind, sections);
  return target.kind === 'SERVICE'
    ? { service: await previewServicePage(target, sections) }
    : { place: await previewPlacePage(target.kind, names, sections) };
}

/** The draft about to be overwritten, when it should still be added to the history. */
async function findUnkeptDraft(page, isAlwaysKept) {
  const latest = await repository.findLatestRevision(page.id);
  if (isDeepStrictEqual(latest?.document, page.draftDocument)) return [];
  const isRecent = latest && Date.now() - latest.createdAt.getTime() < HISTORY_INTERVAL_MS;
  if (isRecent && !isAlwaysKept) return [];
  return [{ event: 'AUTOSAVED', version: page.version, document: page.draftDocument }];
}

/**
 * Saves the draft.
 * version:        the version the changes were made to, or 0 for a new page
 * event:          why it is added to the history. An autosave has none.
 * isDraftKept:    adds the draft it replaces to the history as well
 */
export async function saveDraft(
  { target: input, version, document: raw, event = null, isDraftKept = false },
  userId,
) {
  const { target } = await resolveTarget(input);
  const isPublishing = event === 'PUBLISHED';
  const document = cleanPage(raw);
  if (isPublishing) assertPublishable(document);

  const current = await repository.findPage({ targetKey: target.targetKey });
  if ((current?.version ?? 0) !== version) throw conflict();
  if (current && !event && isDeepStrictEqual(current.draftDocument, document)) return toState(current);

  const revisions = current ? await findUnkeptDraft(current, isDraftKept) : [];
  if (event) revisions.push({ event, version: version + 1, document, userId });

  let saved;
  try {
    saved = await repository.savePage({
      id: current?.id,
      target,
      version,
      data: {
        draftDocument: document,
        ...(isPublishing && {
          publishedDocument: document,
          publishedVersion: version + 1,
          publishedAt: new Date(),
        }),
      },
      revisions,
    });
  } catch (error) {
    // Two people wrote the first version at the same time.
    if (!current && error.code === 'P2002') throw conflict();
    throw error;
  }
  if (!saved) throw conflict();
  if (revisions.length > 0) await repository.pruneRevisions(saved.id, REVISIONS_KEPT);
  return toState(saved);
}

/** The draft stays. Customers see the inherited page, if there is one. */
export async function unpublish(input) {
  const { target } = await resolveTarget(input);
  return toState(await repository.unpublishPage(target.targetKey));
}

const STATUS = {
  published: { publishedVersion: { not: null } },
  draft: { publishedVersion: null },
};

export async function listPages({ q, kind, status, page }) {
  const found = await repository.listPages({
    where: {
      ...(kind && { kind }),
      ...STATUS[status],
      ...(q && {
        OR: ['service', 'country', 'originCountry', 'state', 'city'].map((relation) => ({
          [relation]: { name: { contains: q } },
        })),
      }),
    },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return toPage({ items: found.items.map(toListItem), total: found.total }, page);
}

/** The sections of any page, for copying it. */
export async function getPageDocument(id) {
  const page = await repository.findPageWithNames(id);
  if (!page) throw notFound();
  return { ...toListItem(page), document: completePage(page.draftDocument) };
}

export async function getRevisions(pageId) {
  const revisions = await repository.findRevisions(pageId, 2 * REVISIONS_KEPT);
  return revisions.map(({ user, ...revision }) => ({ ...revision, author: user?.email ?? null }));
}

export async function getRevision(pageId, id) {
  const revision = await repository.findRevision(pageId, id);
  if (!revision) throw notFound();
  return { ...revision, document: completePage(revision.document) };
}
