import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';
import { ButtonLink } from '../components/ui/ButtonLink.jsx';
import { PATHS } from '../constants/paths.js';
import { NavMenu } from './NavMenu.jsx';
import { usePublicNav } from '../hooks/usePublicNav.js';

const toSubLink = (link) => ({ ...link, isSubLink: true });

export function PublicHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const nav = usePublicNav();
  const close = () => setIsOpen(false);

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-5">
        <Logo className="h-10 sm:h-12" />

        <nav aria-label="Main" className="hidden items-center gap-5 lg:flex xl:gap-7">
          {nav.map(({ label, to, children }) =>
            children?.length > 0 ? (
              <NavMenu key={to} label={label} to={to} links={children} />
            ) : (
              <Link
                key={to}
                to={to}
                className="font-medium whitespace-nowrap hover:text-primary hover:underline"
              >
                {label}
              </Link>
            ),
          )}
        </nav>

        <div className="hidden items-center gap-5 lg:flex">
          <Link to={PATHS.LOGIN} className="font-semibold text-primary hover:underline">
            Log in
          </Link>
          <ButtonLink to={PATHS.REGISTER}>Apply for a visa</ButtonLink>
        </div>

        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="mobile-menu"
          aria-label={isOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setIsOpen((open) => !open)}
          className="-mr-2 flex size-12 items-center justify-center text-primary lg:hidden"
        >
          {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>

      {isOpen && (
        <nav
          id="mobile-menu"
          aria-label="Main"
          className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-line px-5 pb-6 lg:hidden"
        >
          {[...nav.flatMap((item) => [item, ...(item.children ?? []).map(toSubLink)]), {
            label: 'Log in',
            to: PATHS.LOGIN,
          }].map(({ label, to, isSubLink }) => (
            <Link
              key={to}
              to={to}
              onClick={close}
              className={`block border-b border-line py-3.5 ${isSubLink ? 'pl-5' : 'text-lg font-medium'}`}
            >
              {label}
            </Link>
          ))}
          <ButtonLink to={PATHS.REGISTER} onClick={close} className="mt-5 w-full">
            Apply for a visa
          </ButtonLink>
        </nav>
      )}
    </header>
  );
}
