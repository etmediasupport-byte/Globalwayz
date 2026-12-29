import { ChevronDown, LayoutDashboard } from 'lucide-react';
import { useId, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const LINK =
  'flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors hover:bg-mist aria-[current=page]:bg-primary aria-[current=page]:text-white';

function Item({ to, icon: Icon, label, end, onNavigate }) {
  return (
    <li>
      <NavLink to={to} end={end} onClick={onNavigate} className={LINK}>
        {Icon && <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />}
        {label}
      </NavLink>
    </li>
  );
}

/** A section with its own pages. It opens by itself when one of them is being shown. */
function CollapsibleItem({ to, icon: Icon, label, pages, onNavigate }) {
  const { pathname } = useLocation();
  const isCurrent = pathname === to || pathname.startsWith(`${to}/`);
  const [isOpen, setIsOpen] = useState(isCurrent);
  const [wasCurrent, setWasCurrent] = useState(isCurrent);
  const listId = useId();

  if (isCurrent !== wasCurrent) {
    setWasCurrent(isCurrent);
    if (isCurrent) setIsOpen(true);
  }

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((open) => !open)}
        className={`${LINK} w-full text-left ${isCurrent ? 'font-semibold' : ''}`}
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />
        <span className="flex-1">{label}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <ul id={listId} hidden={!isOpen} className="mt-0.5 ml-5 space-y-0.5 border-l border-line pl-2">
        {pages.map((page) => (
          <Item
            key={page.path}
            to={page.path ? `${to}/${page.path}` : to}
            end={!page.path}
            label={page.label}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </li>
  );
}

export function DashboardNav({ homePath, sections, onNavigate, ...props }) {
  return (
    <nav aria-label="Dashboard" {...props}>
      <ul>
        <Item
          to={homePath}
          end
          icon={LayoutDashboard}
          label="Dashboard"
          onNavigate={onNavigate}
        />
      </ul>
      {sections.map(({ group, items }) => (
        <div key={group} className="mt-6">
          <h2 className="mb-1.5 px-3 text-sm font-medium text-muted">{group}</h2>
          <ul className="space-y-0.5">
            {items.map(({ path, label, icon, pages }) => {
              const NavItem = pages ? CollapsibleItem : Item;
              return (
                <NavItem
                  key={path}
                  to={`${homePath}/${path}`}
                  label={label}
                  icon={icon}
                  onNavigate={onNavigate}
                  {...(pages && { pages })}
                />
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
