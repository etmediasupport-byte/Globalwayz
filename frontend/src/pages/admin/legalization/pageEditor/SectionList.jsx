import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { createElement } from 'react';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { sectionType } from '../../../../constants/sectionTypes.js';
import { isEmpty, nameOf } from './sectionList.js';
import { SortableList } from './SortableList.jsx';

function noteOf(section) {
  if (!section.isVisible) return 'Hidden';
  if (isEmpty(section)) return 'Empty, so not shown';
  return section.title.trim() ? sectionType(section.type).name : null;
}

/** Moving a row in the page takes the focus away from its buttons. */
const keepFocus = ({ currentTarget }) => requestAnimationFrame(() => currentTarget.focus());

/** actions: { select, setVisible, move, duplicate, remove, add } */
export function SectionList({ sections, selectedId, actions }) {
  return (
    <div>
      <SortableList
        label="Sections"
        items={sections}
        nameOf={nameOf}
        onMove={actions.move}
        className="space-y-2"
        rowClassName={({ id }) =>
          `rounded-xl border bg-white ${id === selectedId ? 'border-primary ring-1 ring-primary' : 'border-line'}`
        }
      >
        {(section, index, handle) => {
          const name = nameOf(section);
          const note = noteOf(section);
          const isSelected = section.id === selectedId;
          return (
            <>
              <div className="flex items-center p-1.5">
                {handle}
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => actions.select(section.id)}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-mist ${section.isVisible ? '' : 'text-muted'}`}
                >
                  {createElement(sectionType(section.type).icon, {
                    'aria-hidden': true,
                    className: 'size-5 shrink-0 text-secondary',
                  })}
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{name}</span>
                    {note && <span className="block truncate text-sm text-muted">{note}</span>}
                  </span>
                </button>
                <IconButton
                  label={section.isVisible ? `Hide ${name}` : `Show ${name}`}
                  icon={section.isVisible ? Eye : EyeOff}
                  onClick={() => actions.setVisible(section.id, !section.isVisible)}
                />
              </div>
              {isSelected && (
                <div className="flex justify-end gap-0.5 border-t border-line px-1.5 py-1">
                  <IconButton
                    label={`Move ${name} up`}
                    icon={ArrowUp}
                    disabled={index === 0}
                    onClick={(event) => {
                      actions.move(index, index - 1);
                      keepFocus(event);
                    }}
                  />
                  <IconButton
                    label={`Move ${name} down`}
                    icon={ArrowDown}
                    disabled={index === sections.length - 1}
                    onClick={(event) => {
                      actions.move(index, index + 1);
                      keepFocus(event);
                    }}
                  />
                  <IconButton
                    label={`Duplicate ${name}`}
                    icon={Copy}
                    onClick={() => actions.duplicate(section.id)}
                  />
                  <IconButton
                    label={`Delete ${name}`}
                    icon={Trash2}
                    onClick={() => actions.remove(section.id)}
                  />
                </div>
              )}
            </>
          );
        }}
      </SortableList>
      <Button variant="outline" className="mt-3 w-full bg-white" onClick={actions.add}>
        <Plus aria-hidden="true" className="size-5" />
        Add a section
      </Button>
    </div>
  );
}
