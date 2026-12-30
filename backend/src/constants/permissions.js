import { ROLES } from './roles.js';

export const PERMISSIONS = Object.freeze({
  LEGALIZATION_VIEW: 'legalization.view',
  LEGALIZATION_MANAGE: 'legalization.manage',
  // Customers' personal details, so kept apart from the catalogue.
  LEGALIZATION_APPLICATIONS: 'legalization.applications',
  NAVIGATION_MANAGE: 'navigation.manage',
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SUPER_ADMIN]: Object.values(PERMISSIONS),
  [ROLES.STAFF]: [PERMISSIONS.LEGALIZATION_VIEW],
});

export const permissionsFor = (role) => ROLE_PERMISSIONS[role] ?? [];
