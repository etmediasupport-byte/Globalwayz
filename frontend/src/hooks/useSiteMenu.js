import { useQuery } from '@tanstack/react-query';
import { FALLBACK_MENU } from '../constants/fallbackMenu.js';
import { getSiteMenu } from '../services/navigationService.js';

/** The menus of the website, as { topBar, main, footer }. */
export function useSiteMenu() {
  const { data: items = FALLBACK_MENU } = useQuery({
    // Starts like the other queries of the catalogue, so a change by the admin refreshes it.
    queryKey: ['legalization', 'site-menu'],
    queryFn: getSiteMenu,
    staleTime: 5 * 60_000,
  });
  return {
    topBar: items.filter(({ placement }) => placement === 'TOP_BAR'),
    main: items.filter(({ placement }) => placement === 'MAIN'),
    footer: items.filter(({ isInFooter, to }) => isInFooter && to),
  };
}
