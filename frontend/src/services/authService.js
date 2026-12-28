import { apiClient } from './apiClient.js';

export async function getSession({ signal } = {}) {
  const { data } = await apiClient.get('/auth/session', { signal });
  return data.user;
}

export async function login(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data.user;
}

export async function logout() {
  await apiClient.post('/auth/logout');
}
