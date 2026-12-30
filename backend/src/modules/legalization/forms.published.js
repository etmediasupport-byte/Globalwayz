import { AppError } from '../../utils/AppError.js';
import * as repository from './forms.repository.js';
import { closeness } from './legalization.places.js';

const PREVIOUS_VERSION_MS = 24 * 60 * 60 * 1000;

/** The service counts most, then the places as everywhere else. */
const rank = (assignment) => (assignment.serviceId ? 16 : 0) + closeness(assignment);

/**
 * The steps used for a service. keep: ids of fields that were answered, whose steps stay in any case.
 * Forms saved before steps could be turned off do not have these settings.
 */
export const stepsFor = (steps, serviceId, keep = new Set()) =>
  steps.filter(
    ({ isEnabled = true, serviceIds = [], fields }) =>
      fields.some(({ id }) => keep.has(id)) ||
      (isEnabled && (serviceIds.length === 0 || serviceIds.includes(serviceId))),
  );

/** The published version of the closest form for a service and places, or null. */
export async function findPublishedForm(choices) {
  const assigned = await repository.findAssignedForms(choices);
  const [closest] = assigned.toSorted((a, b) => rank(b) - rank(a));
  return closest ? repository.findVersion(closest.template.publishedVersionId) : null;
}

/**
 * The version that a customer filled in. When a new one was published while they did, the earlier one
 * is still accepted for a day.
 */
export async function findSubmittedForm(versionId, choices) {
  const current = await findPublishedForm(choices);
  if (current?.id === versionId) return current;
  const sent = current && (await repository.findVersion(versionId));
  const isRecent = current && Date.now() - current.createdAt.getTime() < PREVIOUS_VERSION_MS;
  if (sent?.templateId === current?.templateId && sent && isRecent) return sent;
  throw new AppError(409, 'FORM_CHANGED', 'This form has changed. Open it again to continue.');
}
