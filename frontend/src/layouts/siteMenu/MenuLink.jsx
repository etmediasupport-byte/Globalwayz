import { Link, useLocation } from 'react-router-dom';
import { CountryFlag } from '../../components/legalization/CountryFlag.jsx';
import { ServiceIcon } from '../../components/legalization/ServiceIcon.jsx';

/** The icon or flag of an entry, if it has one, and its text. */
export function MenuLabel({ item: { label, icon, flag }, iconClass = 'size-5 text-secondary' }) {
  return (
    <>
      {flag && (
        <span className="flex w-7 shrink-0">
          <CountryFlag country={flag} />
        </span>
      )}
      {!flag && icon && <ServiceIcon name={icon} className={iconClass} />}
      <span className="min-w-0">{label}</span>
    </>
  );
}

/** A page of the website opens without reloading. Other addresses are ordinary links. */
export function MenuLink({ item: { to, isNewTab }, ...props }) {
  const { pathname } = useLocation();
  const target = isNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  if (!to.startsWith('/')) return <a href={to} {...target} {...props} />;
  return (
    <Link to={to} aria-current={to === pathname ? 'page' : undefined} {...target} {...props} />
  );
}
