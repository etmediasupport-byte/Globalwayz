import { ROLES } from './roles.js';

export const PERMISSIONS = Object.freeze({
  LEGALIZATION_VIEW: 'legalization.view',
  LEGALIZATION_MANAGE: 'legalization.manage',
  // Customers' personal details, so kept apart from the catalogue. Only what is assigned to the user.
  LEGALIZATION_APPLICATIONS: 'legalization.applications',
  // Every enquiry and application, who works on them, and the audit trail.
  LEGALIZATION_ALL_APPLICATIONS: 'legalization.applications.all',
  LEGALIZATION_EXPORT: 'legalization.applications.export',
  NAVIGATION_MANAGE: 'navigation.manage',
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SUPER_ADMIN]: Object.values(PERMISSIONS),
  [ROLES.STAFF]: [PERMISSIONS.LEGALIZATION_VIEW, PERMISSIONS.LEGALIZATION_APPLICATIONS],
});

export const permissionsFor = (role) => ROLE_PERMISSIONS[role] ?? [];
