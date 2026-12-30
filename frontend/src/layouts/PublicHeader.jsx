import { Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';
import { ButtonLink } from '../components/ui/ButtonLink.jsx';
import { PATHS } from '../constants/paths.js';
import { useSiteMenu } from '../hooks/useSiteMenu.js';
import { DesktopMenu } from './siteMenu/DesktopMenu.jsx';
import { MenuLabel, MenuLink } from './siteMenu/MenuLink.jsx';
import { MobileMenu } from './siteMenu/MobileMenu.jsx';

const TRACK = { id: 'track', label: 'Track application', to: PATHS.TRACK, children: [] };
const LOGIN = { id: 'login', label: 'Log in', to: PATHS.LOGIN, children: [] };

const TopBarItem = ({ item, className = '' }) => (
  <MenuLink
    item={item}
    className={`flex items-center gap-2 whitespace-nowrap hover:underline focus-visible:outline-white ${className}`}
  >
    <MenuLabel item={item} iconClass="size-4" />
  </MenuLink>
);

/**
 * On large screens a slim bar scrolls away and the row with the logo stays. The menus come from
 * Navigation Management in the dashboard.
 */
export function PublicHeader() {
  const header = useRef(null);
  const menuButton = useRef(null);
  const { key: locationKey } = useLocation();
  const { topBar, main } = useSiteMenu();
  // The address it was opened at, so it closes by itself on the next page.
  const [openedAt, setOpenedAt] = useState(null);
  const isOpen = openedAt === locationKey;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = ({ target }) => {
      if (!header.current.contains(target)) setOpenedAt(null);
    };
    const onKeyDown = ({ key }) => {
      if (key !== 'Escape') return;
      setOpenedAt(null);
      menuButton.current.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <header ref={header} className="sticky top-0 z-20 border-b border-line bg-white xl:-top-10">
      <div className="hidden bg-primary text-white xl:block">
        <nav
          aria-label="Visa services and account"
          className="mx-auto flex h-10 max-w-7xl items-center gap-6 px-5 text-sm font-medium"
        >
          {topBar.map((item) => (
            <TopBarItem key={item.id} item={item} />
          ))}
          <TopBarItem item={TRACK} className="ml-auto" />
          <TopBarItem item={LOGIN} />
        </nav>
      </div>

      <div className="relative mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5">
        <Logo className="h-10 sm:h-12" />
        <nav aria-label="Main" className="hidden xl:block">
          <DesktopMenu items={main} />
        </nav>
        <div className="hidden shrink-0 xl:block">
          <ButtonLink to={PATHS.REGISTER}>Apply for a visa</ButtonLink>
        </div>

        <button
          ref={menuButton}
          type="button"
          aria-expanded={isOpen}
          aria-controls="mobile-menu"
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setOpenedAt(isOpen ? null : locationKey)}
          className="-mr-2 flex size-12 items-center justify-center text-primary xl:hidden"
        >
          {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {isOpen && (
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain border-t border-line px-5 pb-6 xl:hidden"
        >
          <MobileMenu items={[...main, ...topBar, TRACK, LOGIN]} />
          <ButtonLink to={PATHS.REGISTER} className="mt-5 w-full">
            Apply for a visa
          </ButtonLink>
        </nav>
      )}
    </header>
  );
}
