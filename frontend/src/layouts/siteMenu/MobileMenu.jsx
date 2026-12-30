import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { hasPanel } from './menuItems.js';
import { MenuLabel, MenuLink } from './MenuLink.jsx';

const ROW = 'flex min-h-12 w-full items-center gap-3 py-2.5 text-left aria-[current=page]:text-secondary';
const textOf = (level) => (level === 0 ? 'text-lg font-medium' : '');

function Entry({ item, level }) {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const border = level === 0 ? 'border-b border-line' : '';

  if (!hasPanel(item)) {
    return (
      <li className={border}>
        <MenuLink item={item} className={`${ROW} ${textOf(level)}`}>
          <MenuLabel item={item} />
        </MenuLink>
      </li>
    );
  }
  return (
    <li className={border}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((open) => !open)}
        className={`${ROW} ${textOf(level)} ${level === 1 ? 'font-semibold' : ''}`}
      >
        <MenuLabel item={item} />
        <ChevronDown
          aria-hidden="true"
          className={`ml-auto size-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <ul id={listId} hidden={!isOpen} className="mb-3 border-l-2 border-line pl-4">
        {item.to && (
          <li>
            <MenuLink item={item} className={`${ROW} font-medium text-secondary`}>
              {item.isGroup ? `All ${item.label}` : item.label}
            </MenuLink>
          </li>
        )}
        {item.children.map((child) => (
          <Entry key={child.id} item={child} level={level + 1} />
        ))}
      </ul>
    </li>
  );
}

/** The same menu for small screens, where every group opens in place. */
export const MobileMenu = ({ items }) => (
  <ul>
    {items.map((item) => (
      <Entry key={item.id} item={item} level={0} />
    ))}
  </ul>
);
