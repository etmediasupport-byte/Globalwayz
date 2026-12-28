import { LayoutDashboard } from 'lucide-react';
import { NavLink } from 'react-router-dom';

function Item({ to, icon: Icon, label, end, onNavigate }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        onClick={onNavigate}
        className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors hover:bg-mist aria-[current=page]:bg-primary aria-[current=page]:text-white"
      >
        <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.8} />
        {label}
      </NavLink>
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
            {items.map(({ path, label, icon }) => (
              <Item
                key={path}
                to={`${homePath}/${path}`}
                label={label}
                icon={icon}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
