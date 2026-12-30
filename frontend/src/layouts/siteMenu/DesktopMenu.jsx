import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { hasPanel, isCurrentItem, isWidePanel } from './menuItems.js';
import { MenuLabel, MenuLink } from './MenuLink.jsx';
import { MenuPanel } from './MenuPanel.jsx';

// Long enough that crossing the header does not open a menu, or lose the one that is open.
const OPEN_DELAY = 120;
const CLOSE_DELAY = 220;

const TOP =
  'flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 font-medium whitespace-nowrap transition-colors hover:bg-mist aria-expanded:bg-mist data-current:text-secondary data-current:underline data-current:decoration-2 data-current:underline-offset-8';

const within = (root, selector) =>
  [...root.querySelectorAll(selector)].filter((element) => !element.closest('[hidden]'));

/**
 * The menu of the header on large screens. A panel opens when the mouse rests on its entry, and
 * a click or the keyboard keeps it open. Needs a "relative" parent, which wide panels fill.
 */
export function DesktopMenu({ items }) {
  const root = useRef(null);
  const timer = useRef(null);
  const baseId = useId();
  const { key: locationKey, pathname } = useLocation();
  // { id, isPinned }: a pinned panel stays when the mouse leaves it.
  const [open, setOpen] = useState(null);
  const [shownAt, setShownAt] = useState(locationKey);

  if (shownAt !== locationKey) {
    setShownAt(locationKey);
    setOpen(null);
  }

  const change = (next, delay = 0) => {
    clearTimeout(timer.current);
    if (delay) timer.current = setTimeout(() => setOpen(next), delay);
    else setOpen(next);
  };
  useEffect(() => () => clearTimeout(timer.current), [locationKey]);

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = ({ target }) => {
      if (!root.current.contains(target)) setOpen(null);
    };
    const onKeyDown = ({ key }) => {
      if (key !== 'Escape') return;
      // Back to the entry, unless the visitor is busy somewhere else.
      const entry = document.activeElement.closest('[data-menu-item]');
      if (root.current.contains(entry)) entry.querySelector('[data-top]').focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  /** Left and right move between the entries of the header, up and down inside a panel. */
  const onKeyDown = (event) => {
    const { key, target } = event;
    const move = (list, index) => {
      event.preventDefault();
      list[(index + list.length) % list.length]?.focus();
    };
    if (target.matches('[data-top]')) {
      const tops = within(root.current, '[data-top]');
      const index = tops.indexOf(target);
      if (key === 'ArrowRight') move(tops, index + 1);
      if (key === 'ArrowLeft') move(tops, index - 1);
      if (key === 'Home') move(tops, 0);
      if (key === 'End') move(tops, -1);
      if (key === 'ArrowDown' && target.hasAttribute('aria-expanded')) {
        event.preventDefault();
        const panel = target.nextElementSibling;
        // Shown at once, because a hidden element cannot be focused.
        panel.hidden = false;
        change({ id: target.dataset.top, isPinned: true });
        within(panel, 'a, button')[0]?.focus();
      }
      return;
    }
    const entry = target.closest('[data-menu-item]');
    const list = within(entry, 'a, button');
    const index = list.indexOf(target);
    // The first of the list is the entry of the header itself.
    if (key === 'ArrowDown') move(list, index + 1);
    if (key === 'ArrowUp') move(list, index - 1);
    if (key === 'Home') move(list, 1);
    if (key === 'End') move(list, -1);
  };

  return (
    <ul
      ref={root}
      onKeyDown={onKeyDown}
      onBlur={({ relatedTarget }) => {
        // Empty after a click on plain text, which is not a reason to close.
        if (relatedTarget && !root.current.contains(relatedTarget)) change(null);
      }}
      className="flex flex-wrap items-center"
    >
      {items.map((item) => {
        const current = isCurrentItem(item, pathname) || undefined;
        if (!hasPanel(item)) {
          return (
            <li key={item.id} data-menu-item>
              <MenuLink item={item} data-top={item.id} data-current={current} className={TOP}>
                <MenuLabel item={item} />
              </MenuLink>
            </li>
          );
        }
        const isShown = open?.id === item.id;
        const isPinned = isShown && open.isPinned;
        const isWide = isWidePanel(item);
        const panelId = `${baseId}-${item.id}`;
        return (
          <li
            key={item.id}
            data-menu-item
            className={isWide ? '' : 'relative'}
            onPointerEnter={({ pointerType }) => {
              if (pointerType !== 'mouse') return;
              if (isShown) clearTimeout(timer.current);
              else change({ id: item.id, isPinned: false }, OPEN_DELAY);
            }}
            onPointerLeave={({ pointerType }) => {
              if (pointerType !== 'mouse') return;
              if (isPinned) clearTimeout(timer.current);
              else change(isShown || !open ? null : open, CLOSE_DELAY);
            }}
          >
            <button
              type="button"
              data-top={item.id}
              data-current={current}
              aria-expanded={isShown}
              aria-controls={panelId}
              onClick={() => change(isPinned ? null : { id: item.id, isPinned: true })}
              className={TOP}
            >
              <MenuLabel item={item} />
              <ChevronDown
                aria-hidden="true"
                className={`size-4 transition-transform ${isShown ? 'rotate-180' : ''}`}
              />
            </button>
            <div
              id={panelId}
              hidden={!isShown}
              className={`absolute top-full z-30 max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain rounded-b-2xl border border-line bg-white shadow-xl ${
                isWide ? 'inset-x-0 p-6' : 'left-0 w-80 p-3'
              }`}
            >
              <MenuPanel item={item} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
