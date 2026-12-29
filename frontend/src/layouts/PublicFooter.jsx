import { Link } from 'react-router-dom';
import logo from '../assets/images/logo.webp';
import { PATHS } from '../constants/paths.js';
import { usePublicNav } from '../hooks/usePublicNav.js';

const ACCOUNT_LINKS = [
  { label: 'Log in', to: PATHS.LOGIN },
  { label: 'Register', to: PATHS.REGISTER },
];

export function PublicFooter() {
  const nav = usePublicNav();
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[auto_1fr] md:gap-20">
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
            {[...nav, ...ACCOUNT_LINKS].map(({ label, to }) => (
              <Link key={to} to={to} className="font-medium hover:text-primary hover:underline">
                {label}
              </Link>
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
