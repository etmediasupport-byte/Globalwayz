import { env } from '../config/env.js';

// The server stores this address in every page (backend/src/modules/cms/cms.sanitize.js).
const MEDIA_PATH = '/api/v1/media/';

/** The website and the API can have different addresses, such as during development. */
export const withMediaAddress = (html) =>
  html.replaceAll(`src="${MEDIA_PATH}`, () => `src="${env.apiBaseUrl}/media/`);

const IMAGE_NAME = /\/media\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/;

/** The name of one of our own images, or null for any other address. */
export const imageNameIn = (address) => IMAGE_NAME.exec(address ?? '')?.[1] ?? null;

/** The same rule as safeHref in the backend's cms.document.js. */
export function isSafeHref(value) {
  const href = value.trim();
  // eslint-disable-next-line no-control-regex
  if (!href || /[\\\s\u0000-\u001f]/.test(href)) return false;
  if (/^\/(?!\/)/.test(href) || /^(mailto|tel):[^/]/i.test(href)) return true;
  return /^https?:\/\//i.test(href) && URL.canParse(href);
}

/** The address of a button may also be a section of the same page, such as #contact. */
export const isButtonHref = (value) =>
  /^#[a-z0-9-]{1,60}$/.test(value.trim()) || isSafeHref(value);

/** "example.com" and "me@example.com" are meant as addresses too. */
export function completeHref(value) {
  const href = value.trim();
  if (isSafeHref(href) || !href) return href;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(href)) return `mailto:${href}`;
  return /^[\w-]+(\.[\w-]+)+([/?#:]\S*)?$/.test(href) ? `https://${href}` : href;
}
