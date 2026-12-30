import { useLocation } from 'react-router-dom';
import { PATHS } from '../../../../constants/paths.js';

/**
 * Admins and staff use the same pages. Staff see only what is assigned to them. This decides what is
 * shown; the server checks every request itself.
 */
export function useWorkspace() {
  const isStaff = useLocation().pathname.startsWith(PATHS.STAFF);
  const base = isStaff ? PATHS.STAFF : `${PATHS.ADMIN}/legalization`;
  const plural = (kind) => (kind === 'enquiry' ? 'enquiries' : 'applications');
  return {
    seesAll: !isStaff,
    casePath: (kind, id) => `${base}/${plural(kind)}/${id}`,
    listPath: (kind) => (isStaff ? PATHS.STAFF : `${base}/applications?tab=${plural(kind)}`),
  };
}
