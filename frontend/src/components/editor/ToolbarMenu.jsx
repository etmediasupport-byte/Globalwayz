import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { keepSelection } from './keepSelection.js';

/** A button that opens a small panel. children is a function of close(). */
export function ToolbarMenu({ label, icon: Icon, color, children }) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = ({ target }) => ref.current?.contains(target) || setIsOpen(false);
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setIsOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        title={label}
        onMouseDown={keepSelection}
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-10 items-center gap-0.5 rounded-lg px-2 hover:bg-mist aria-expanded:bg-mist"
      >
        <span className="flex flex-col items-center">
          <Icon aria-hidden="true" className="size-5" />
          {color !== undefined && (
            <span
              className="mt-0.5 h-1 w-5 rounded-full border border-line"
              style={{ background: color ?? 'transparent' }}
            />
          )}
        </span>
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </button>
      {isOpen && (
        <div className="absolute top-full left-0 z-30 mt-1 rounded-xl border border-line bg-white p-3 shadow-lg">
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
}
