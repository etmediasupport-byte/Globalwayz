import { keepSelection } from './keepSelection.js';

const ACTIONS = [
  ['addRowBefore', 'Row above'],
  ['addRowAfter', 'Row below'],
  ['deleteRow', 'Delete row'],
  ['addColumnBefore', 'Column left'],
  ['addColumnAfter', 'Column right'],
  ['deleteColumn', 'Delete column'],
  ['mergeOrSplit', 'Merge or split cells'],
  ['toggleHeaderRow', 'Heading row'],
  ['toggleHeaderColumn', 'Heading column'],
  ['deleteTable', 'Delete table'],
];

/** Shown while the cursor is in a table. */
export function TableBar({ editor }) {
  return (
    <div
      role="group"
      aria-label="Table"
      className="flex flex-wrap gap-x-1 border-t border-line px-2 py-1"
    >
      {ACTIONS.map(([command, label]) => (
        <button
          key={command}
          type="button"
          onMouseDown={keepSelection}
          onClick={() => editor.chain().focus()[command]().run()}
          className={`min-h-9 rounded-lg px-2.5 text-sm font-medium hover:bg-mist ${
            command === 'deleteTable' ? 'text-red-700' : ''
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
