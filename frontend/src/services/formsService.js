import { apiClient } from './apiClient.js';

const FORMS = '/legalization/admin/forms';
const APPLICATIONS = '/legalization/admin/applications';

async function upload(path, values, file) {
  const form = new FormData();
  Object.entries(values).forEach(([name, value]) => form.append(name, value));
  form.append('file', file); // After the values, because the server reads them first.
  const { data } = await apiClient.post(path, form, { timeout: 120_000 });
  return data.file;
}

// --- Public website. The token opens a saved quote: see legalizationService.js. ---

/**
 * Keeps what is entered so far. values: { token, formVersionId, answers, stepId, order, checkStepId }.
 * With checkStepId the answers of that step are checked too. Resolves to { savedAt, quote }.
 */
export async function saveFormDraft(values) {
  const { data } = await apiClient.post('/legalization/quotes/draft', values, { timeout: 30_000 });
  return data;
}

/** Changes the service and choices of a quote. Resolves to the same as openQuote. */
export async function changeQuoteChoices({ token, order: { service, choices, answers } }) {
  const { data } = await apiClient.post('/legalization/quotes/choices', {
    ...choices,
    token,
    service,
    answers,
  });
  return data;
}

/**
 * values: { token, formVersionId, answers, total }, where total is the price the customer saw.
 * Resolves to { reference, isEmailed }.
 */
export async function submitForm(values) {
  const { data } = await apiClient.post('/legalization/quotes/submit', values, { timeout: 30_000 });
  return data;
}

/** values: { token, formVersionId, fieldId }. Resolves to { id, name, size }. */
export const uploadFormFile = (values, file) => upload('/legalization/quotes/files', values, file);

// --- The form of an application, for staff ---

/** Resolves to the form with its answers, or null when no form is used there. */
export async function getApplicationForm(id, { signal } = {}) {
  const { data } = await apiClient.get(`${APPLICATIONS}/${id}/form`, { signal });
  return data.form;
}

/** values: { formVersionId, answers } */
export async function saveApplicationForm(id, values) {
  await apiClient.put(`${APPLICATIONS}/${id}/form`, values, { timeout: 30_000 });
}

/** values: { formVersionId, fieldId } */
export const uploadApplicationFile = (id, values, file) =>
  upload(`${APPLICATIONS}/${id}/files`, values, file);

export const applicationFileUrl = (id, fileId) =>
  apiClient.getUri({ url: `${APPLICATIONS}/${id}/files/${fileId}` });

// --- The form builder ---

export async function listForms(params, { signal } = {}) {
  const { data } = await apiClient.get(FORMS, { params, signal });
  return data;
}

/** values: { name, description, copyOf } */
export async function createForm(values) {
  const { data } = await apiClient.post(FORMS, values);
  return data.form;
}

export async function getForm(id, { signal } = {}) {
  const { data } = await apiClient.get(`${FORMS}/${id}`, { signal });
  return data.form;
}

/** values: { version, steps, isPublishing } */
export async function saveForm(id, values) {
  const { data } = await apiClient.put(`${FORMS}/${id}`, values, { timeout: 30_000 });
  return data.form;
}

/** values: { name, description, assignments } */
export async function saveFormSettings(id, values) {
  const { data } = await apiClient.put(`${FORMS}/${id}/settings`, values);
  return data.form;
}

export async function unpublishForm(id) {
  const { data } = await apiClient.post(`${FORMS}/${id}/unpublish`);
  return data.form;
}

export async function setFormArchived(id, isArchived) {
  await apiClient.patch(`${FORMS}/${id}/archive`, { isArchived });
}

export async function deleteForm(id) {
  await apiClient.delete(`${FORMS}/${id}`);
}

export async function getFormVersions(id, { signal } = {}) {
  const { data } = await apiClient.get(`${FORMS}/${id}/versions`, { signal });
  return data.versions;
}

export async function getFormVersion(id, versionId, { signal } = {}) {
  const { data } = await apiClient.get(`${FORMS}/${id}/versions/${versionId}`, { signal });
  return data.version;
}

/** The steps as a customer with these choices gets them. values: { steps, serviceId, countryId, ... } */
export async function previewForm(values, { signal } = {}) {
  const { data } = await apiClient.post(`${FORMS}/preview`, values, { signal });
  return data.form;
}
