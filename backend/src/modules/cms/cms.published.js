import { byCloseness } from '../legalization/legalization.places.js';
import * as repository from './cms.repository.js';
import { STANDARD_PAGE, toPublicSections } from './cms.sections.js';

const orAny = (key, id) => ({ OR: [{ [key]: null }, ...(id ? [{ [key]: id }] : [])] });

/** Pages that may be shown for a target: its own, and those it inherits from. */
const WHERE = {
  SERVICE: ({ serviceId, countryId, originCountryId, stateId, cityId }) => ({
    kind: 'SERVICE',
    serviceId,
    AND: [
      orAny('countryId', countryId),
      orAny('originCountryId', originCountryId),
      orAny('stateId', stateId),
      orAny('cityId', cityId),
    ],
  }),
  COUNTRY: ({ countryId }) => ({ kind: 'COUNTRY', countryId }),
  STATE: ({ stateId }) => ({ kind: 'STATE', stateId }),
  // A city without a page of its own shows the one of its state.
  CITY: ({ cityId, stateId }) => ({ OR: [{ kind: 'CITY', cityId }, { kind: 'STATE', stateId }] }),
};

/**
 * The published page of the most specific place, or undefined.
 * target: { kind, serviceId, countryId, originCountryId, stateId, cityId }. A city needs its stateId.
 */
export async function findClosestPage(target, { exceptId } = {}) {
  const pages = await repository.findPublished(WHERE[target.kind](target));
  return byCloseness(pages.filter(({ id }) => id !== exceptId))[0];
}

/** What customers see for a target. Without a published page, the standard sections. */
export async function getPublishedSections(target) {
  const page = await findClosestPage(target);
  const document = page && (await repository.findPublishedDocument(page.id));
  return toPublicSections(document ?? STANDARD_PAGE);
}
