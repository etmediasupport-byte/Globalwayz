import logo from '../assets/images/logo.webp';
import { PATHS } from '../constants/paths.js';
import { useSiteMenu } from '../hooks/useSiteMenu.js';
import { MenuLink } from './siteMenu/MenuLink.jsx';

const ACCOUNT_LINKS = [
  { id: 'track', label: 'Track application', to: PATHS.TRACK },
  { id: 'login', label: 'Log in', to: PATHS.LOGIN },
  { id: 'register', label: 'Register', to: PATHS.REGISTER },
];

export function PublicFooter() {
  const { footer } = useSiteMenu();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 md:grid-cols-[auto_1fr] md:gap-20">
        <img
          src={logo}
          alt="Globalwayz: your gateway to global solutions"
          width="1200"
          height="276"
          loading="lazy"
          className="h-auto w-72"
        />
        <div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3">
            {[...footer, ...ACCOUNT_LINKS].map((item) => (
              <MenuLink
                key={item.id}
                item={item}
                className="font-medium hover:text-primary hover:underline"
              >
                {item.label}
              </MenuLink>
            ))}
          </nav>
          <p className="mt-6 max-w-2xl text-sm leading-relaxed text-muted">
            Globalwayz is a private visa assistance service and is not part of any government. Visa
            decisions are made only by the embassy, consulate or immigration authority concerned.
          </p>
          <p className="mt-3 text-sm text-muted">© {new Date().getFullYear()} Globalwayz</p>
        </div>
      </div>
    </footer>
  );
}
