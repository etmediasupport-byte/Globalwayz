import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';
import { ButtonLink } from '../components/ui/ButtonLink.jsx';
import { PATHS } from '../constants/paths.js';
import { PUBLIC_NAV } from '../constants/publicNav.js';

export function PublicHeader() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <header className="sticky top-0 z-20 border-b border-accent/40 bg-white">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-5">
        <Logo className="h-10 sm:h-12" />

        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {PUBLIC_NAV.map(({ label, to }) => (
            <Link key={to} to={to} className="font-medium hover:text-primary hover:underline">
              {label}
            </Link>
          ))}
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
          className="border-t border-accent/40 px-5 pb-6 lg:hidden"
        >
          {[...PUBLIC_NAV, { label: 'Log in', to: PATHS.LOGIN }].map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              onClick={close}
              className="block border-b border-accent/40 py-3.5 text-lg font-medium"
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
