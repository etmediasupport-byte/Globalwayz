import { apiClient } from './apiClient.js';

/* Enquiries and applications have much in common, so together they are called cases. */

const ADMIN = '/legalization/admin';
/** kind: enquiry or application */
const urlOf = (kind) => `${ADMIN}/${kind === 'enquiry' ? 'enquiries' : 'applications'}`;

export async function listCases(kind, params, { signal } = {}) {
  const { data } = await apiClient.get(urlOf(kind), { params, signal });
  return data;
}

export async function getCase(kind, id, { signal } = {}) {
  const { data } = await apiClient.get(`${urlOf(kind)}/${id}`, { signal });
  return data.item;
}

/** Everything the filters match, as a file. */
export async function exportCases(kind, params) {
  const { data } = await apiClient.get(`${urlOf(kind)}/export`, {
    params,
    responseType: 'blob',
    timeout: 120_000,
  });
  return data;
}

/** values: { statusId, note }. The customer sees the note. */
export async function changeCaseStatus(kind, id, values) {
  await apiClient.post(`${urlOf(kind)}/${id}/status`, values);
}

/** Only staff see notes. */
export async function addNote(kind, id, text) {
  await apiClient.post(`${urlOf(kind)}/${id}/notes`, { text });
}

export async function sendMessage(kind, id, text) {
  await apiClient.post(`${urlOf(kind)}/${id}/messages`, { text });
}

/** userId: null when nobody works on it. */
export async function assignCase(kind, id, userId) {
  await apiClient.put(`${urlOf(kind)}/${id}/assignee`, { userId });
}

/** values: { currency, lines, discounts, taxes, reason } */
export async function reviseQuote(kind, id, values) {
  await apiClient.put(`${urlOf(kind)}/${id}/quote`, values);
}

export async function setCaseArchived(kind, id, isArchived) {
  await apiClient.patch(`${urlOf(kind)}/${id}/archive`, { isArchived });
}

/** items: [{ name, note }] */
export async function requestDocuments(id, items) {
  await apiClient.post(`${urlOf('application')}/${id}/requests`, { items });
}

/** values: { status, problem }, where status is ACCEPTED, CANCELLED, or OPEN to ask again. */
export async function checkRequest(id, requestId, values) {
  await apiClient.patch(`${urlOf('application')}/${id}/requests/${requestId}`, values);
}

export async function listAudit(params, { signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/audit`, { params, signal });
  return data;
}
