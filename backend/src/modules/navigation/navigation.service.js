import { AppError } from '../../utils/AppError.js';
import { DEFAULT_MENU } from './navigation.defaults.js';
import { buildMenu } from './navigation.menu.js';
import * as repository from './navigation.repository.js';

/** The menus of the website. */
export async function getMenu() {
  const [saved, records] = await Promise.all([
    repository.findMenu(),
    repository.findMenuRecords(),
  ]);
  return buildMenu(saved?.items ?? DEFAULT_MENU, records).items;
}

/** The menu as the admin arranged it. version is 0 until it was saved once. */
export async function getSavedMenu() {
  const saved = await repository.findMenu();
  return {
    items: saved?.items ?? DEFAULT_MENU,
    version: saved?.version ?? 0,
    defaultItems: DEFAULT_MENU,
  };
}

export async function saveMenu({ items, version }) {
  if (!(await repository.saveMenu(items, version))) {
    throw new AppError(
      409,
      'CONFLICT',
      'Someone else changed the menu in the meantime. Reload the page to continue with their version.',
    );
  }
  return getSavedMenu();
}

/** What visitors would see with these items. Nothing is saved. */
export const previewMenu = async (items) => buildMenu(items, await repository.findMenuRecords());

export const { findRecords, updateRecord } = repository;

export const reorderRecords = (kind, ids) => repository.reorderRecords(kind, [...new Set(ids)]);
