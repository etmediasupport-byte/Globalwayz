import { AppError } from '../../utils/AppError.js';
import { prepareForm } from './forms.answers.js';
import { defaultSteps } from './forms.defaults.js';
import * as repository from './forms.repository.js';
import { assertPublishable, cleanSteps, optionListIdsIn, stepsSchema } from './forms.schema.js';
import { completeOrigin } from './legalization.places.js';
import { notFound, PAGE_SIZE, toPage } from './legalization.service.js';

/** What the admin sees of a template. */
const toForm = ({ publishedVersion, publishedDraft, draftSteps, ...form }) => ({
  ...form,
  publishedNumber: publishedVersion?.number ?? null,
  publishedAt: publishedVersion?.createdAt ?? null,
  hasUnpublishedChanges: Boolean(publishedVersion) && publishedDraft !== form.version,
  // Adds settings that did not exist yet when it was saved.
  ...(draftSteps && { steps: stepsSchema.parse(draftSteps) }),
});

const STATUS = {
  published: { archivedAt: null, publishedVersionId: { not: null } },
  draft: { archivedAt: null, publishedVersionId: null },
  archived: { archivedAt: { not: null } },
};

export async function listForms({ q, status, page }) {
  const { items, total } = await repository.listForms({
    where: { ...(STATUS[status] ?? { archivedAt: null }), ...(q && { name: { contains: q } }) },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  return toPage({ items: items.map(toForm), total }, page);
}

async function findForm(id) {
  const form = await repository.findForm(id);
  if (!form) throw notFound();
  return form;
}

export const getForm = async (id) => toForm(await findForm(id));

const starterSteps = async () => defaultSteps(await repository.findOptionListId('DELIVERY_METHOD'));

/** copyOf: another form to start from. The copy is a draft that is not used anywhere yet. */
export async function createForm({ copyOf, ...values }) {
  const draftSteps = copyOf ? (await findForm(copyOf)).draftSteps : await starterSteps();
  return toForm(await repository.createForm({ ...values, draftSteps }));
}

/** Saves the draft, and with isPublishing also publishes it. version: the one that was changed. */
export async function saveForm(id, { version, steps: raw, isPublishing }, userId) {
  const { archivedAt } = await findForm(id);
  if (archivedAt)
    throw new AppError(409, 'ARCHIVED', 'Restore this from the archive before changing it');
  const steps = cleanSteps(raw);
  if (isPublishing) {
    const lists = await repository.findOptionLists(optionListIdsIn(steps));
    assertPublishable(steps, new Map(lists.map((list) => [list.id, list])));
  }
  const saved = isPublishing
    ? await repository.publishForm(id, version, steps, userId)
    : await repository.saveDraft(id, version, steps);
  if (!saved) {
    throw new AppError(
      409,
      'CONFLICT',
      'This form was changed in another window or by someone else',
    );
  }
  return toForm(saved);
}

const PLACE_KEYS = ['serviceId', 'countryId', 'originCountryId', 'stateId'];
const targetKeyOf = (assignment) => PLACE_KEYS.map((key) => assignment[key] ?? '-').join(':');
const nameOfTarget = ({ service, country, originCountry, state }) =>
  [
    service?.name ?? 'Every service',
    country && `used in ${country.name}`,
    (state ?? originCountry) && `issued in ${(state ?? originCountry).name}`,
  ]
    .filter(Boolean)
    .join(', ');

/** The name of a form and where it is used. This does not wait for the form to be published again. */
export async function saveSettings(id, { assignments, ...values }) {
  await findForm(id);
  const completed = await Promise.all(assignments.map(completeOrigin));
  const byKey = new Map(completed.map((assignment) => [targetKeyOf(assignment), assignment]));
  const [taken] = await repository.findTakenTargets(id, [...byKey.keys()]);
  if (taken) {
    const message = `“${taken.template.name}” is already used for: ${nameOfTarget(taken)}`;
    throw new AppError(409, 'TAKEN', message, [{ field: 'body.assignments', message }]);
  }
  const rows = [...byKey].map(([targetKey, assignment]) => ({ ...assignment, targetKey }));
  return toForm(await repository.saveSettings(id, { ...values, assignments: rows }));
}

/** Customers get the next wider form, or the questions of the service. The draft stays. */
export async function unpublishForm(id) {
  return toForm(
    await repository.updateForm(id, {
      publishedVersionId: null,
      publishedDraft: null,
    }),
  );
}

/** An archived form is not used anywhere, so another one can take its places. */
export async function setFormArchived(id, isArchived) {
  await findForm(id);
  return toForm(
    await repository.updateForm(
      id,
      isArchived
        ? {
            archivedAt: new Date(),
            publishedVersionId: null,
            publishedDraft: null,
            assignments: { deleteMany: {} },
          }
        : { archivedAt: null },
    ),
  );
}

export async function deleteForm(id) {
  const { archivedAt } = await findForm(id);
  if (!archivedAt) throw new AppError(409, 'NOT_ARCHIVED', 'Archive this before deleting it');
  await repository.deleteForm(id); // Refused by the database when an application was made with it.
}

export async function getVersions(id) {
  await findForm(id);
  const versions = await repository.findVersions(id);
  return versions.map(({ publishedBy, _count: count, ...version }) => ({
    ...version,
    author: publishedBy?.email ?? null,
    applications: count.applications,
  }));
}

export async function getVersion(id, versionId) {
  const version = await repository.findVersion(versionId);
  if (version?.templateId !== id) throw notFound();
  return { ...version, steps: stepsSchema.parse(version.steps) };
}

/** Any steps, also ones that are not saved yet, as a customer would get them. */
export async function previewForm({ steps, ...places }) {
  const choices = await completeOrigin(places);
  return prepareForm({ id: null, steps: cleanSteps(steps) }, { choices });
}
