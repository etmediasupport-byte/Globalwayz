import { PATHS } from './paths.js';
import { ROLES } from './roles.js';

/** Where someone goes after signing in. */
export const HOMES = Object.freeze({
  [ROLES.SUPER_ADMIN]: PATHS.ADMIN,
  [ROLES.STAFF]: PATHS.STAFF,
  [ROLES.TRAVEL_PARTNER]: PATHS.PARTNER,
  [ROLES.CUSTOMER]: PATHS.CUSTOMER,
});
