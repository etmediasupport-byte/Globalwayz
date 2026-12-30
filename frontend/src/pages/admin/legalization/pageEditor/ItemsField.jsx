import { ChevronDown, Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { ItemField } from './fields.jsx';
import { change, insertAt, move, newId, newItem } from './sectionList.js';
import { SortableList } from './SortableList.jsx';

/** The repeating entries of a section. type: the items of its description in sectionTypes.js. */
export function ItemsField({ type, items, onChange }) {
  const [openId, setOpenId] = useState(null);
  const nameOf = (item, index) => item.title.trim() || `${type.one} ${index + 1}`;
  const add = () => {
    const item = newItem(type);
    onChange([...items, item]);
    setOpenId(item.id);
  };
  const duplicate = (index) => {
    const copy = { ...items[index], id: newId() };
    onChange(insertAt(items, index + 1, copy));
    setOpenId(copy.id);
  };

  return (
    <fieldset>
      <legend className="mb-2 font-semibold">
        {type.name}
        {items.length > 0 && <span className="font-normal text-muted"> ({items.length})</span>}
      </legend>
      <SortableList
        label={type.name}
        items={items}
        nameOf={nameOf}
        onMove={(from, to) => onChange(move(items, from, to))}
        className="space-y-2"
        rowClassName={() => 'rounded-lg border border-line bg-white'}
      >
        {(item, index, handle) => {
          const name = nameOf(item, index);
          const isOpen = item.id === openId;
          return (
            <>
              <div className="flex items-center p-1">
                {handle}
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left font-medium hover:bg-mist"
                >
                  <span className="min-w-0 flex-1 truncate first-letter:uppercase">{name}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`size-5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                <IconButton label={`Duplicate ${name}`} icon={Copy} onClick={() => duplicate(index)} />
                <IconButton
                  label={`Delete ${name}`}
                  icon={Trash2}
                  onClick={() => onChange(items.filter(({ id }) => id !== item.id))}
                />
              </div>
              {isOpen && (
                <div className="space-y-4 border-t border-line p-4">
                  {type.fields.map((field) => (
                    <ItemField
                      key={field.name}
                      field={field}
                      value={item[field.name]}
                      onChange={(value) => onChange(change(items, item.id, { [field.name]: value }))}
                    />
                  ))}
                </div>
              )}
            </>
          );
        }}
      </SortableList>
      <Button variant="outline" className={items.length > 0 ? 'mt-2' : ''} onClick={add}>
        <Plus aria-hidden="true" className="size-5" />
        Add a {type.one}
      </Button>
    </fieldset>
  );
}
