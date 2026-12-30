import { apiClient } from './apiClient.js';

const ADMIN = '/legalization/admin';

// --- Public website ---

export async function getLegalizationOverview({ signal } = {}) {
  const { data } = await apiClient.get('/legalization', { signal });
  return data;
}

/** address: { destination, originCountry, state, city } web addresses, for a combination. */
export async function getLegalizationService(slug, address, { signal } = {}) {
  const { data } = await apiClient.get(`/legalization/services/${encodeURIComponent(slug)}`, {
    params: address,
    signal,
  });
  return data.service;
}

/**
 * Resolves to { quote, fields, visaCategories, translationOptions }: the price and speeds, what else
 * the calculator asks, and the options for these places.
 */
export async function getLegalizationEstimate(slug, choices, { signal } = {}) {
  const { data } = await apiClient.get(
    `/legalization/services/${encodeURIComponent(slug)}/quote`,
    { params: choices, signal },
  );
  return data;
}

/** kind: countries, states or cities */
export async function getLegalizationPlace(kind, slug, { signal } = {}) {
  const { data } = await apiClient.get(
    `/legalization/places/${kind}/${encodeURIComponent(slug)}`,
    { signal },
  );
  return data.place;
}

export async function sendEnquiry(values) {
  await apiClient.post('/legalization/enquiries', values);
}

/** token: the secret of a review link. Resolves to { customerName, service, country, isSent }. */
export async function openReview(token, { signal } = {}) {
  const { data } = await apiClient.post('/legalization/reviews/open', { token }, { signal });
  return data;
}

/** image: an optional picture, as a Blob */
export async function sendReview({ image, ...values }) {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => form.append(key, value));
  if (image) form.append('image', image, 'picture.jpg');
  await apiClient.post('/legalization/reviews', form, { timeout: 60_000 });
}

/*
 * Quotes. The token is a secret that opens the saved quote. It is only sent in request bodies,
 * because addresses end up in logs.
 */

/** Saves a quote and resolves to { quote, reference, token, expiresAt }. */
export async function createQuote(values) {
  const { data } = await apiClient.post('/legalization/quotes', values);
  return data;
}

export async function openQuote(token, { signal } = {}) {
  const { data } = await apiClient.post('/legalization/quotes/open', { token }, { signal });
  return data;
}

/** Resolves to the reference of the new application. */
export async function applyForQuote(values) {
  const { data } = await apiClient.post('/legalization/quotes/apply', values);
  return data.reference;
}

// --- Admin: resource is a key of LEGALIZATION_RESOURCES. For applications see casesService.js ---

export async function listItems(resource, params, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/${resource}`, { params, signal });
  return data;
}

export async function saveItem(resource, id, values) {
  const { data } = id
    ? await apiClient.put(`${ADMIN}/${resource}/${id}`, values)
    : await apiClient.post(`${ADMIN}/${resource}`, values);
  return data.item;
}

export async function setItemStatus(resource, id, isActive) {
  await apiClient.patch(`${ADMIN}/${resource}/${id}/status`, { isActive });
}

export async function getItem(resource, id, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/${resource}/${id}`, { signal });
  return data.item;
}

export async function setItemPublished(resource, id, isPublished) {
  await apiClient.patch(`${ADMIN}/${resource}/${id}/publish`, { isPublished });
}

/** status: PENDING, APPROVED or REJECTED. Only for reviews. */
export async function setItemApproval(resource, id, status) {
  await apiClient.patch(`${ADMIN}/${resource}/${id}/approval`, { status });
}

/** action: activate, deactivate, publish, unpublish, approve, reject or archive */
export async function changeItems(resource, ids, action) {
  const { data } = await apiClient.post(`${ADMIN}/${resource}/bulk`, { ids, action });
  return data.count;
}

/** ids: all items of a list, in their new order. */
export async function reorderItems(resource, ids) {
  await apiClient.post(`${ADMIN}/${resource}/reorder`, { ids });
}

/** Copies items to { serviceIds, categoryId, countryId, ... } and resolves to how many were added. */
export async function copyItems(resource, ids, target) {
  const { data } = await apiClient.post(`${ADMIN}/${resource}/copy-items`, { ids, ...target });
  return data.count;
}

/** What customers see for { serviceId, countryId, stateId, withDrafts }. */
export async function previewItems(resource, params, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/${resource}/preview`, { params, signal });
  return data.items;
}

/** A PDF or image that everyone may open. Resolves to the name to save with the record. */
export async function uploadSample(file) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiClient.post(`${ADMIN}/samples`, form, { timeout: 60_000 });
  return data.name;
}

/** Resolves to the name to save with the record. */
export async function uploadImage(file) {
  const form = new FormData();
  form.append('image', file);
  const { data } = await apiClient.post(`${ADMIN}/images`, form, { timeout: 60_000 });
  return data.name;
}

export async function setItemArchived(resource, id, isArchived) {
  await apiClient.patch(`${ADMIN}/${resource}/${id}/archive`, { isArchived });
}

export async function deleteItem(resource, id) {
  await apiClient.delete(`${ADMIN}/${resource}/${id}`);
}

// --- Admin: combinations ---

/** Resolves to { created, existing }. */
export async function createMappings(values) {
  const { data } = await apiClient.post(`${ADMIN}/mappings/generate`, values);
  return data;
}

/** Also copies the content made for exactly that combination. */
export async function duplicateMapping(id, values) {
  await apiClient.post(`${ADMIN}/mappings/${id}/duplicate`, values);
}

/** How many active items each level has, by kind of content. */
export async function getContentLevels(place, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/content-levels`, { params: place, signal });
  return data.levels;
}

/** from and to: { serviceId, countryId, originCountryId, stateId } */
export async function copyContent(resource, from, to) {
  await apiClient.post(`${ADMIN}/${resource}/copy`, { from, to });
}

// --- Admin: everything else ---

const getAdmin = (path, key) =>
  async function load({ signal } = {}) {
    const { data } = await apiClient.get(`${ADMIN}/${path}`, { signal });
    return data[key];
  };

export const getReferences = getAdmin('references', 'references');
export const getStatistics = getAdmin('statistics', 'statistics');
export const getFormFields = getAdmin('form-fields', 'fields');
export const getEmailStatus = getAdmin('email-status', 'isConfigured');

/** The same as getLegalizationEstimate, also for services that are not published yet. */
export async function getAdminEstimate(serviceId, choices, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/quote`, {
    params: { serviceId, ...choices },
    signal,
  });
  return data;
}

/** What customers pay now (live), and what they would pay if the drafts were published. */
export async function simulatePrice(params, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/prices/simulation`, { params, signal });
  return data.simulation;
}

/** Resolves to the secret of a link with which the customer can write a review. */
export async function createReviewLink(id) {
  const { data } = await apiClient.post(`${ADMIN}/applications/${id}/review-link`);
  return data.token;
}
