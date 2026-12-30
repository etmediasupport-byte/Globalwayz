import { createElement } from 'react';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { SECTION_TYPES } from '../../../../constants/sectionTypes.js';

/** onAdd(type) adds a section. A page may have several of the same type. */
export function AddSectionDialog({ onAdd, onClose }) {
  return (
    <Modal title="Add a section" isWide onClose={onClose}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTION_TYPES.map(({ id, name, hint, icon }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onAdd(id)}
              className="flex h-full w-full items-start gap-3.5 rounded-xl border border-line p-4 text-left transition-colors hover:border-primary hover:bg-mist"
            >
              {createElement(icon, {
                'aria-hidden': true,
                className: 'mt-0.5 size-6 shrink-0 text-secondary',
              })}
              <span>
                <span className="block font-bold">{name}</span>
                <span className="mt-0.5 block text-muted">{hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
