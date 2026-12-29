import { PATHS } from '../constants/paths.js';
import { PUBLIC_NAV } from '../constants/publicNav.js';
import { useLegalizationOverview } from './useLegalizationOverview.js';

/**
 * The legalization entry appears once a service is published. Its children are the services the
 * admin chose to show in the menu.
 */
export function usePublicNav() {
  const { data } = useLegalizationOverview();
  if (!data?.services.length) return PUBLIC_NAV;
  return [
    ...PUBLIC_NAV,
    {
      label: 'Apostille',
      to: PATHS.LEGALIZATION,
      children: data.services
        .filter(({ showInNav }) => showInNav)
        .map(({ name, slug }) => ({ label: name, to: `${PATHS.LEGALIZATION}/${slug}` })),
    },
  ];
}
