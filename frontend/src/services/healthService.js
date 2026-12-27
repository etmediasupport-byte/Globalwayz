import { apiClient } from './apiClient.js';

export async function getHealth({ signal } = {}) {
  const { data } = await apiClient.get('/health', { signal });
  return data;
}
