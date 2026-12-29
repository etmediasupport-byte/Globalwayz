import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';

/** A header entry that opens a list of links. */
export function NavMenu({ label, to, links }) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const close = () => setIsOpen(false);

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center gap-1 font-medium whitespace-nowrap hover:underline"
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          className={`size-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {/* Focusable, so that a click on its scrollbar does not close it. */}
      <div
        id={panelId}
        hidden={!isOpen}
        tabIndex={-1}
        className="absolute top-full right-0 z-30 mt-4 max-h-[70vh] w-80 overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-lg outline-none"
      >
        <ul>
          {[...links, { label: 'All services', to }].map((link, index) => (
            <li key={link.to} className={index === links.length ? 'mt-1 border-t border-line pt-1' : ''}>
              <Link
                to={link.to}
                onClick={close}
                className="block rounded-lg px-3 py-2.5 font-medium hover:bg-mist"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
