import { useQuery } from '@tanstack/react-query';
import { getMenuRecords } from '../../../services/navigationService.js';
import { LEGALIZATION_KEY } from '../legalization/useLegalization.js';

export const RECORDS_KEY = [...LEGALIZATION_KEY, 'menu-records'];

/** Services, categories, countries and states with how they appear in the menus. */
export const useMenuRecords = () => useQuery({ queryKey: RECORDS_KEY, queryFn: getMenuRecords });

/** Why visitors cannot see it, whatever the menu says. */
export function statusOf({ isActive, isPublished = true }) {
  if (!isPublished) return 'Draft';
  return isActive ? null : 'Inactive';
}
