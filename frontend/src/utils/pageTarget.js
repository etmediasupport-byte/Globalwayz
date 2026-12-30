import { PATHS } from '../constants/paths.js';

const KEYS = ['serviceId', 'countryId', 'originCountryId', 'stateId', 'cityId'];

export const PAGE_KINDS = [
  { id: 'SERVICE', name: 'Service or combination' },
  { id: 'COUNTRY', name: 'Country' },
  { id: 'STATE', name: 'State' },
  { id: 'CITY', name: 'City' },
];
/** Shown wherever nobody built a page yet. */
export const TEMPLATE_KINDS = [
  { id: 'SERVICE_TEMPLATE', name: 'Standard page of services' },
  { id: 'PLACE_TEMPLATE', name: 'Standard page of countries, states and cities' },
];
export const ALL_KINDS = [...PAGE_KINDS, ...TEMPLATE_KINDS];
export const isTemplate = ({ kind }) => TEMPLATE_KINDS.some(({ id }) => id === kind);

function toParams(target) {
  const params = new URLSearchParams({ kind: target.kind });
  KEYS.filter((key) => target[key]).forEach((key) => params.set(key, target[key]));
  return params;
}

/** The address of the page builder for one page. */
export const pageEditorPath = (target) =>
  `${PATHS.ADMIN}/legalization/page-editor?${toParams(target)}`;

/** The address of its preview. revisionId: an earlier version instead of the draft. */
export function pagePreviewPath(target, revisionId) {
  const params = toParams(target);
  if (revisionId) params.set('revisionId', revisionId);
  return `${PATHS.PAGE_PREVIEW}?${params}`;
}

/** Reads the page out of either address. */
export const targetIn = (searchParams) =>
  Object.fromEntries(
    ['kind', ...KEYS].filter((key) => searchParams.get(key)).map((key) => [key, searchParams.get(key)]),
  );
