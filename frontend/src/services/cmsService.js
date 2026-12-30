import { apiClient } from './apiClient.js';

// The page editor. target: { kind, serviceId, countryId, originCountryId, stateId, cityId }

/**
 * Resolves to { title, path, isReachable, page, standard, inherited }. page is null before the first
 * save, and standard is then what to start with.
 */
export async function getPage(target, { signal } = {}) {
  const { data } = await apiClient.get('/cms/page', { params: target, signal });
  return data;
}

/** values: { target, version, document, event, isDraftKept }. The event PUBLISHED publishes. */
export async function savePage(values) {
  const { data } = await apiClient.put('/cms/page', values, { timeout: 30_000 });
  return data.page;
}

/** The draft, or an earlier version, as the website will show it: { service } or { place }. */
export async function previewPage(target, revisionId, { signal } = {}) {
  const { data } = await apiClient.get('/cms/page/preview', {
    params: { ...target, revisionId },
    signal,
  });
  return data;
}

export async function unpublishPage(target) {
  const { data } = await apiClient.post('/cms/page/unpublish', { target });
  return data.page;
}

export async function listPages(params, { signal } = {}) {
  const { data } = await apiClient.get('/cms/pages', { params, signal });
  return data;
}

/** The draft of any page, for copying it. */
export async function getPageDocument(id, { signal } = {}) {
  const { data } = await apiClient.get(`/cms/pages/${id}`, { signal });
  return data.page;
}

export async function getRevisions(id, { signal } = {}) {
  const { data } = await apiClient.get(`/cms/pages/${id}/revisions`, { signal });
  return data.revisions;
}

export async function getRevision(id, revisionId, { signal } = {}) {
  const { data } = await apiClient.get(`/cms/pages/${id}/revisions/${revisionId}`, { signal });
  return data.revision;
}

async function upload(path, name, file, timeout) {
  const form = new FormData();
  form.append(name, file);
  const { data } = await apiClient.post(path, form, { timeout });
  return data;
}

/** Resolves to { html, skippedImages }. */
export const importWordFile = (file) => upload('/cms/import', 'document', file, 120_000);

/** Resolves to the name to save in the page. */
export const uploadPageImage = async (file) =>
  (await upload('/cms/images', 'image', file, 60_000)).name;
