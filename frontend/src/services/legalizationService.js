import { apiClient } from './apiClient.js';

const ADMIN = '/legalization/admin';

// --- Public website ---

export async function getLegalizationOverview({ signal } = {}) {
  const { data } = await apiClient.get('/legalization', { signal });
  return data;
}

export async function getLegalizationService(slug, { signal } = {}) {
  const { data } = await apiClient.get(`/legalization/services/${encodeURIComponent(slug)}`, {
    signal,
  });
  return data.service;
}

export async function getLegalizationQuote(slug, choices, { signal } = {}) {
  const { data } = await apiClient.get(
    `/legalization/services/${encodeURIComponent(slug)}/quote`,
    { params: choices, signal },
  );
  return data.quote;
}

export async function sendEnquiry(values) {
  await apiClient.post('/legalization/enquiries', values);
}

// --- Admin: resource is a key of LEGALIZATION_RESOURCES, or "applications" or "enquiries" ---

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

/** action: activate, deactivate, publish, unpublish or archive */
export async function changeItems(resource, ids, action) {
  const { data } = await apiClient.post(`${ADMIN}/${resource}/bulk`, { ids, action });
  return data.count;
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

export async function getAdminQuote(serviceId, choices, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/quote`, {
    params: { serviceId, ...choices },
    signal,
  });
  return data.quote;
}

export const getApplication = (id, options) => getItem('applications', id, options);

export async function addApplicationEvent(id, values) {
  await apiClient.post(`${ADMIN}/applications/${id}/events`, values);
}

export async function setEnquiryStatus(id, status) {
  await apiClient.patch(`${ADMIN}/enquiries/${id}/status`, { status });
}
