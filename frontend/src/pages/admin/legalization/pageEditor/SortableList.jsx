import {
  closestCenter,
  DndContext,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { useState } from 'react';

/** Follows the pointer, because an open row can be much taller than the others. */
function findTarget(args) {
  const within = pointerWithin(args);
  return within.length > 0 ? within : closestCenter(args);
}

const vertically = ({ transform }) => ({ ...transform, x: 0 });

const KEYS = { ArrowUp: -1, ArrowDown: 1 };
const INSTRUCTIONS = { draggable: 'Press the up or down arrow key to move it.' };

function Row({ item, index, name, className, onStep, children }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      onKeyDown={(event) => {
        const step = KEYS[event.key];
        if (!step) return;
        event.preventDefault();
        const handleElement = event.currentTarget;
        onStep(index, index + step);
        // Moving an element in the page takes the focus away from it.
        requestAnimationFrame(() => handleElement.focus());
      }}
      aria-label={`Drag ${name}`}
      title="Drag, or use the arrow keys"
      className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted hover:bg-mist active:cursor-grabbing"
    >
      <GripVertical aria-hidden="true" className="size-5" />
    </button>
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${className} ${isDragging ? 'relative z-10 shadow-xl' : ''}`}
    >
      {children(item, index, handle)}
    </li>
  );
}

/**
 * A list whose rows can be dragged with the mouse or a finger, or moved with the arrow keys.
 * children(item, index, handle) draws a row, with the handle somewhere inside it.
 */
export function SortableList({ items, nameOf, onMove, label, className = '', rowClassName, children }) {
  const [message, setMessage] = useState('');
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const indexOf = (id) => items.findIndex((item) => item.id === id);
  const describe = ({ id }) => nameOf(items[indexOf(id)], indexOf(id));
  const place = (over) => `position ${indexOf(over.id) + 1} of ${items.length}`;
  const step = (from, to) => {
    if (to < 0 || to >= items.length) return;
    onMove(from, to);
    setMessage(`${nameOf(items[from], from)} is now at position ${to + 1} of ${items.length}.`);
  };
  const announcements = {
    onDragStart: ({ active }) => `Picked up ${describe(active)}.`,
    onDragOver: ({ active, over }) => over && `${describe(active)} is at ${place(over)}.`,
    onDragEnd: ({ active, over }) => over && `${describe(active)} was dropped at ${place(over)}.`,
    onDragCancel: ({ active }) => `${describe(active)} stays where it was.`,
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findTarget}
      modifiers={[vertically]}
      accessibility={{ announcements, screenReaderInstructions: INSTRUCTIONS }}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id) onMove(indexOf(active.id), indexOf(over.id));
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ol aria-label={label} className={className}>
          {items.map((item, index) => (
            <Row
              key={item.id}
              item={item}
              index={index}
              name={nameOf(item, index)}
              onStep={step}
              className={rowClassName?.(item) ?? ''}
            >
              {children}
            </Row>
          ))}
        </ol>
      </SortableContext>
      <p role="status" className="sr-only">
        {message}
      </p>
    </DndContext>
  );
}
