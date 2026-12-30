import { apiClient } from './apiClient.js';

/*
 * For customers. What they may see depends on the email addresses they have proven to own, which the
 * server keeps in a cookie that scripts cannot read.
 */

const URL = '/legalization/tracking';

/** Sends a code to the address. The answer is the same for every address. */
export async function sendCode(email) {
  await apiClient.post('/auth/codes', { email }, { timeout: 30_000 });
}

export async function startTracking({ email, code }) {
  await apiClient.post('/auth/tracking', { email, code });
}

export async function stopTracking() {
  await apiClient.delete('/auth/tracking');
}

/** Resolves to { emails, items }. Without a proven address both are empty. */
export async function listOwn({ signal } = {}) {
  const { data } = await apiClient.get(URL, { signal });
  return data;
}

/** kind: enquiry or application */
export async function openOwn(kind, id, { signal } = {}) {
  const { data } = await apiClient.get(`${URL}/${kind}/${id}`, { signal });
  return data.item;
}

export async function writeMessage(kind, id, text) {
  const { data } = await apiClient.post(`${URL}/${kind}/${id}/messages`, { text });
  return data.item;
}

export async function uploadDocument(id, requestId, file) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiClient.post(
    `${URL}/application/${id}/requests/${requestId}/files`,
    form,
    { timeout: 120_000 },
  );
  return data.item;
}

/** Resolves to the secret with which the application form opens the quote. */
export async function continueQuote(id) {
  const { data } = await apiClient.post(`${URL}/enquiry/${id}/link`);
  return data.token;
}
