import { apiClient } from './apiClient.js';

export async function getSession({ signal } = {}) {
  const { data } = await apiClient.get('/auth/session', { signal });
  return data.user;
}

export async function login(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data.user;
}

/** values: { email, code, password }. The code was sent to the address: see trackingService.js. */
export async function register(values) {
  const { data } = await apiClient.post('/auth/register', values);
  return data.user;
}

export async function logout() {
  await apiClient.post('/auth/logout');
}
