import { apiClient } from './apiClient.js';

const ADMIN = '/navigation/admin';

/** Only what visitors may see, with the address of every page. */
export async function getSiteMenu({ signal } = {}) {
  const { data } = await apiClient.get('/navigation', { signal });
  return data.items;
}

/** Resolves to { items, version, defaultItems }. */
export async function getSavedMenu({ signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/menu`, { signal });
  return data;
}

/** version: the one that was loaded. Fails when someone else saved in the meantime. */
export async function saveMenu({ items, version }) {
  const { data } = await apiClient.put(`${ADMIN}/menu`, { items, version });
  return data;
}

/** Resolves to { items, hiddenIds }: the menu visitors would get, and what has nothing to show. */
export async function previewMenu(items, { signal } = {}) {
  const { data } = await apiClient.post(`${ADMIN}/menu/preview`, { items }, { signal });
  return data;
}

/** Resolves to { services, categories, countries, states }. */
export async function getMenuRecords({ signal } = {}) {
  const { data } = await apiClient.get(`${ADMIN}/records`, { signal });
  return data;
}

/** values: { showInNav, navLabel } */
export async function updateMenuRecord(kind, id, values) {
  await apiClient.put(`${ADMIN}/records/${kind}/${id}`, values);
}

export async function reorderMenuRecords(kind, ids) {
  await apiClient.put(`${ADMIN}/records/${kind}/order`, { ids });
}
