import { apiClient } from './apiClient.js';

export async function getAdminOverview({ signal } = {}) {
  const { data } = await apiClient.get('/analytics/admin-overview', { signal });
  return data.overview;
}
